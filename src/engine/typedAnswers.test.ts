import { expect, it } from 'vitest'
import { content } from '../content'
import { clozeContext, nearWords, recallTyped } from './questions/generate'
import { checkTyped } from './text'

const ctx = { pool: content.words, lang: 'tr' as const }

it.each([['tıred', 'tired'], ['quıet', 'quiet'], ['bıas', 'bias']])('accepts %s from a Turkish keyboard', (typed, word) => {
  expect(checkTyped(typed, [word])).toBe('correct')
  expect(checkTyped(word.toUpperCase().replaceAll('I', 'İ'), [word])).toBe('correct')
})

it('offers synonyms and words with the same Turkish meaning as redirects, never as accepted answers', () => {
  const reluctant = content.wordById.get('reluctant')!
  const q = recallTyped(reluctant, ctx)
  expect(q.near).toContain('unwilling')
  expect(q.accept).toEqual(['reluctant'])
  expect(clozeContext(reluctant, ctx)?.near).toContain('unwilling')
  const twin = { ...reluctant, id: 'u-twin', word: 'loath', synonyms: [] }
  expect(nearWords(reluctant, [...content.words, twin])).toContain('loath')
  for (const w of content.words) expect(nearWords(w, content.words), w.id).not.toContain(w.word.toLowerCase())
})
