import { expect, it } from 'vitest'
import { content } from '../../content'
import { parseCsv } from '../../lib/csv'
import { normalise, wordsToCsv } from './wordImport'

it('reads every exported vocabulary example, category and synonym in its original order', () => {
  const rows: Record<string, unknown>[] = JSON.parse(JSON.stringify(content.words))
  const restored = rows.map(normalise)
  expect(restored.flatMap(w => w?.examples ?? [])).toEqual(content.words.flatMap(w => w.examples))
  for (const [index, w] of content.words.entries()) {
    expect(restored[index]).toMatchObject({
      word: w.word, tr: w.tr, ipa: w.ipa, pos: w.pos, level: w.level, definition: w.definition,
      categories: w.categories, synonyms: w.synonyms, antonyms: w.antonyms, examples: w.examples,
    })
  }
})

it('accepts singular examples from old JSON and CSV, without copying ownership or IDs', () => {
  const old = normalise({ id: 'old', profileId: 'a', word: 'tea', tr: 'çay', example: 'Hot tea.', category: 'daily|travel' })
  expect(old).toMatchObject({ examples: ['Hot tea.'], categories: ['daily', 'travel'] })
  expect(old).not.toHaveProperty('id')
  expect(old).not.toHaveProperty('profileId')
  const [header, first] = parseCsv(wordsToCsv([content.words[0]!]))
  const row = Object.fromEntries(header!.map((key, i) => [key, first![i]]))
  expect(normalise(row)?.examples).toEqual([first![3]])
})

it('rejects malformed arrays instead of coercing them to strings', () => {
  const row = { word: 'word', tr: 'kelime' }
  for (const key of ['examples', 'synonyms', 'antonyms', 'categories']) {
    expect(normalise({ ...row, [key]: [null, {}] })).toBeNull()
  }
})
