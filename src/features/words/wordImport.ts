import { CATEGORIES, CEFR_LEVELS, type Category, type Cefr, type Word } from '../../content/schema'
import type { CustomWord } from '../../db/types'
import { parseCsv, toCsv } from '../../lib/csv'

export type NewCustomWord = Omit<CustomWord, 'id' | 'profileId' | 'createdAt' | 'updatedAt'>

const asLevel = (v: unknown): Cefr => (CEFR_LEVELS.includes(String(v).toUpperCase() as Cefr) ? (String(v).toUpperCase() as Cefr) : 'B1')
const asCats = (v: unknown): Category[] => String(v ?? '').split(/[|/]/).map((x) => x.trim().toLowerCase()).filter((x): x is Category => (CATEGORIES as readonly string[]).includes(x))

function normalise(r: Record<string, unknown>): NewCustomWord | null {
  const word = String(r.word ?? '').trim()
  const tr = String(r.tr ?? r.turkish ?? r.meaning ?? '').trim()
  if (!word || !tr || word.length > 60) return null
  const example = String(r.example ?? '').trim()
  return {
    word, tr: tr.slice(0, 200), definition: String(r.definition ?? '').trim().slice(0, 300), pos: String(r.pos ?? 'other').trim().toLowerCase(),
    level: asLevel(r.level), categories: asCats(r.category ?? r.categories), examples: example ? [example.slice(0, 300)] : [],
    ipa: r.ipa ? String(r.ipa) : undefined, synonyms: [], antonyms: [],
  }
}

function readRows(text: string): unknown[] {
  const trimmed = text.trim()
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const rows: unknown = JSON.parse(trimmed)
    if (!Array.isArray(rows)) throw new Error('Expected a word list')
    return rows
  }
  const [header, ...body] = parseCsv(trimmed)
  if (!header) return []
  const cols = header.map(h => h.trim().toLowerCase())
  return body.map(r => Object.fromEntries(cols.map((c, i) => [c, r[i] ?? ''])))
}

/** Parse completely before opening the write transaction. */
export function readWordRows(text: string) {
  const rows = readRows(text)
  const words: NewCustomWord[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue
    const fields = row as Record<string, unknown>
    if (typeof fields.word !== 'string' || typeof (fields.tr ?? fields.turkish ?? fields.meaning) !== 'string') continue
    const word = normalise(fields)
    if (word) words.push(word)
  }
  return { words, rejected: rows.length - words.length }
}

export function wordsToCsv(words: Word[]): string {
  return toCsv([
    ['word', 'tr', 'definition', 'example', 'pos', 'level', 'category'],
    ...words.map((w) => [w.word, w.tr, w.definition, (w.examples[0] ?? '').replace(/[{}]/g, ''), w.pos, w.level, w.categories.join('|')]),
  ])
}
