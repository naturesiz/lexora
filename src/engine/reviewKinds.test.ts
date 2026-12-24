import { expect, it } from 'vitest'
import { content } from '../content'
import type { Attempt, DnaKey, QuestionKind } from '../db/types'
import { DNA_KEYS, dnaKeyForKind, emptyDna } from './dna'
import { lastWordKinds } from './lastWordKinds'
import { adaptiveReviewKinds, reviewKinds } from './learningLoop'
import { firstAvailable, wordFormation } from './questions/generate'
import { mulberry32 } from './random'

function weakest(key: DnaKey) {
  const dna = emptyDna()
  for (const k of DNA_KEYS) dna[k] = { n: 4, correct: 3, ema: k === key ? 0.69 : 0.7, lastAt: 1 }
  return dna
}

it.each(DNA_KEYS)('always prioritises the weaker %s channel, even across a small gap', key => {
  const rng = mulberry32(24)
  for (let i = 0; i < 100; i++) {
    const kinds = adaptiveReviewKinds(weakest(key), rng)
    expect(dnaKeyForKind(kinds[0]!)).toBe(key)
    expect(new Set(kinds).size).toBe(kinds.length)
  }
})

it('breaks equal strengths reproducibly and keeps every channel reachable', () => {
  function draws() {
    const rng = mulberry32(120)
    return Array.from({ length: 100 }, () => dnaKeyForKind(adaptiveReviewKinds(emptyDna(), rng)[0]!))
  }
  expect(draws()).toEqual(draws())
  expect(new Set(draws())).toEqual(new Set(DNA_KEYS))
})

it('varies repeated reviews, preserves occasional repeats and skips unavailable formats', () => {
  const rng = mulberry32(12)
  const word = content.wordById.get('family')!
  const ctx = { pool: content.words, lang: 'tr' as const, rng }
  const dna = weakest('listening')
  const sequence: QuestionKind[] = []
  for (let i = 0; i < 100; i++) {
    const q = firstAvailable(word, adaptiveReviewKinds(dna, rng, sequence.at(-1)), ctx)
    sequence.push(q.kind)
  }
  const repeats = sequence.filter((kind, i) => kind === sequence[i - 1]).length
  expect(new Set(sequence)).toEqual(new Set(['listening-sentence', 'listening-word']))
  expect(repeats).toBeGreaterThan(0)
  expect(repeats).toBeLessThan(25)
  expect(firstAvailable({ ...word, examples: [] }, adaptiveReviewKinds(dna, rng, 'listening-word'), ctx).kind)
    .toBe('listening-word')
})

it('uses the latest non-placement kind for each word in either query order', () => {
  const row: Attempt = { id: 'a', profileId: 'p', wordId: 'cat', itemId: 'cat', at: 1, updatedAt: 1,
    kind: 'meaning-choice', correct: true, skill: 'vocabulary', ms: 900, context: 'review' }
  const attempts: Attempt[] = [row, { ...row, at: 2, kind: 'recall-typed' },
    { ...row, at: 3, context: 'placement' }, { ...row, wordId: 'bird' }]
  const expected = new Map([['cat', 'recall-typed'], ['bird', 'meaning-choice']])
  expect(lastWordKinds(attempts)).toEqual(expected)
  expect(lastWordKinds(attempts.reverse())).toEqual(expected)
})

it('falls back when a word form is ambiguous, identical or lacks plausible alternatives', () => {
  const ctx = { pool: content.words, lang: 'en' as const, rng: mulberry32(12) }
  const word = content.wordById.get('avoid')!
  expect(wordFormation({ ...word, family: ['avoidable (adj)', 'unavoidable (adj)'] }, ctx)).toBeNull()
  expect(wordFormation({ ...word, family: ['avoid (n)'] }, ctx)).toBeNull()
  expect(wordFormation(word, { ...ctx, pool: [word] })).toBeNull()
  expect(wordFormation(content.wordById.get('family')!, ctx)).toBeNull()
  for (const w of content.words) {
    const q = wordFormation(w, ctx)
    if (!q) continue
    expect(q.options).toContain(q.answer)
    expect(q.options).not.toContain(w.word)
    expect(new Set(q.options).size).toBeGreaterThanOrEqual(3)
  }
})

// Builds seven questions for every word, each from the whole bank, so the time grows with the bank.
it('asks for writing until it succeeds unaided, then checks other channels', { timeout: 30_000 }, () => {
  const rng = mulberry32(7)
  const ctx = { pool: content.words, lang: 'tr' as const, rng }
  let typed = 0, other = 0
  for (const word of content.words) {
    expect(firstAvailable(word, reviewKinds(emptyDna(), false, rng, 'cloze-context'), ctx).kind).toBe('recall-typed')
    let proven = false
    let previous: QuestionKind | undefined
    for (let i = 0; i < 6; i++) {
      const { kind } = firstAvailable(word, reviewKinds(weakest('listening'), proven, rng, previous), ctx)
      if (kind === 'recall-typed') typed++
      else other++
      proven = kind === 'recall-typed'
      previous = kind
    }
  }
  expect(typed / (typed + other)).toBeGreaterThanOrEqual(0.5)
  expect(other).toBeGreaterThan(0)
  const kinds = reviewKinds(weakest('usage'), false, rng)
  expect(new Set(kinds).size).toBe(kinds.length)
})
