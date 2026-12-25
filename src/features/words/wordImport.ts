import { CATEGORIES, CEFR_LEVELS } from '../../content/constants'
import type { Category, Cefr, Word } from '../../content/schema'
import type { CustomWord } from '../../db/types'
import { parseCsv, toCsv } from '../../lib/csv'

export type NewCustomWord = Omit<CustomWord, 'id' | 'profileId' | 'createdAt' | 'updatedAt'>

const asLevel = (v: unknown): Cefr => (CEFR_LEVELS.includes(String(v).toUpperCase() as Cefr) ? (String(v).toUpperCase() as Cefr) : 'B1')
const isTextList = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string')

function categories(value: unknown): Category[] | null {
  if (value == null) return []
  const values = typeof value === 'string' ? value.split(/[|/]/) : value
  if (!isTextList(values)) return null
  return values.map(x => x.trim().toLowerCase()).filter((x): x is Category => (CATEGORIES as readonly string[]).includes(x))
}

export function normalise(r: Record<string, unknown>): NewCustomWord | null {
  const meaning = r.tr ?? r.turkish ?? r.meaning
  if (typeof r.word !== 'string' || typeof meaning !== 'string') return null
  const word = r.word.trim()
  const tr = meaning.trim()
  if (!word || !tr || word.length > 60) return null

  const cats = categories(r.category ?? r.categories)
  const single = typeof r.example === 'string' ? r.example.trim() : ''
  const examples = r.examples ?? (single ? [single.slice(0, 300)] : [])
  const synonyms = r.synonyms ?? []
  const antonyms = r.antonyms ?? []
  if (!cats || !isTextList(examples) || !isTextList(synonyms) || !isTextList(antonyms)) return null
  return {
    word, tr: tr.slice(0, 200), definition: String(r.definition ?? '').trim().slice(0, 300), pos: String(r.pos ?? 'other').trim().toLowerCase(),
    level: asLevel(r.level), categories: cats, examples,
    ipa: typeof r.ipa === 'string' ? r.ipa : undefined, synonyms, antonyms,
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

export type ImportIssue = { record: number, reason: 'format' | 'word' | 'meaning' | 'length' }

/** Parse completely before opening the write transaction. */
export function readWordRows(text: string) {
  const rows = readRows(text)
  const words: NewCustomWord[] = []
  const issues: ImportIssue[] = []
  for (const [index, row] of rows.entries()) {
    const reject = (reason: ImportIssue['reason']) => issues.push({ record: index + 1, reason })
    if (!row || typeof row !== 'object' || Array.isArray(row)) { reject('format'); continue }
    const fields = row as Record<string, unknown>
    const tr = fields.tr ?? fields.turkish ?? fields.meaning
    if (typeof fields.word !== 'string' || !fields.word.trim()) { reject('word'); continue }
    if (fields.word.trim().length > 60) { reject('length'); continue }
    if (typeof tr !== 'string' || !tr.trim()) { reject('meaning'); continue }
    const word = normalise(fields)
    if (word) words.push(word)
    else reject('format')
  }
  return { words, rejected: issues.length, issues }
}

export function wordsToCsv(words: Word[]): string {
  return toCsv([
    ['word', 'tr', 'definition', 'example', 'pos', 'level', 'category'],
    ...words.map((w) => [w.word, w.tr, w.definition, (w.examples[0] ?? '').replace(/[{}]/g, ''), w.pos, w.level, w.categories.join('|')]),
  ])
}
