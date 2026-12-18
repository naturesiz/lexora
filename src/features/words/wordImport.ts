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

/** Parses CSV (header row required) or JSON array. Invalid rows are skipped. */
export function parseWordFile(text: string): NewCustomWord[] {
  const trimmed = text.trim()
  if (trimmed.startsWith('[')) {
    try {
      const arr = JSON.parse(trimmed) as unknown[]
      return arr.map((x) => (x && typeof x === 'object' ? normalise(x as Record<string, unknown>) : null)).filter((x): x is NewCustomWord => !!x)
    } catch { return [] }
  }
  const rows = parseCsv(trimmed)
  const [head, ...body] = rows
  if (!head) return []
  const cols = head.map((h) => h.trim().toLowerCase())
  return body.map((r) => normalise(Object.fromEntries(cols.map((c, i) => [c, r[i] ?? ''])))).filter((x): x is NewCustomWord => !!x)
}

export function wordsToCsv(words: Word[]): string {
  return toCsv([
    ['word', 'tr', 'definition', 'example', 'pos', 'level', 'category'],
    ...words.map((w) => [w.word, w.tr, w.definition, (w.examples[0] ?? '').replace(/[{}]/g, ''), w.pos, w.level, w.categories.join('|')]),
  ])
}
