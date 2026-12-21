import { expect, it } from 'vitest'
import { content } from '../content'
import type { Attempt } from '../db/types'
import { DAY_MS } from '../lib/date'
import { natureRecall, natureSupport } from './natureReview'
import { natureQuestion, NATURE_LAST } from './naturePractice'

const now = DAY_MS * 100
const row: Attempt = { profileId: 'p', wordId: 'family', id: '1', itemId: 'family',
  at: now - DAY_MS, updatedAt: now, kind: 'recall-typed', skill: 'vocabulary',
  context: 'review', correct: true, unassisted: true, ms: 1600 }
const prior = { ...row, at: now - 2 * DAY_MS, id: '2' }
const peers = Array.from({ length: 8 }, (_, i) => ({ ...row, wordId: String(i), ms: 3000 + i * 100 }))
const support = (items: Attempt[]) => natureSupport('p', items, now).get('family') ?? 'guided'
const ctx = { pool: content.words, lang: 'tr' as const }
const family = content.wordById.get('family')!

it('uses separate days and personal typing speed, with no fixed fast-answer cutoff', () => {
  expect(support([prior, ...peers, row])).toBe('independent')
  expect(support([row, prior, ...peers.map(p => ({ ...p, ms: 1200 }))])).toBe('guided')
  expect(support([row, prior, ...peers.slice(1)])).toBe('guided')
  expect(support([row, prior, ...peers.map(p => ({ ...p, profileId: 'other' }))])).toBe('guided')
  expect(support([row, prior, ...peers.map(p => ({ ...p, kind: 'reverse-choice' as const }))])).toBe('guided')
  expect(support([row, { ...prior, at: row.at - 1000 }, ...peers])).toBe('guided')
})

it('interruptions, guesses, assistance and stale evidence cannot remove hints', () => {
  for (const patch of [{ ms: 300 }, { ms: 62000 }, { unassisted: false }, { unassisted: undefined },
    { context: 'learn' as const }, { profileId: 'other' }, { at: now - 91 * DAY_MS }]) {
    expect(support([row, { ...prior, ...patch }, ...peers])).toBe('guided')
    expect(support([{ ...row, ...patch }, prior, ...peers])).toBe('guided')
  }
})

it('restores choice after a miss and moves back to writing after recognition', () => {
  const miss = { ...row, correct: false }
  expect(support([miss, prior, ...peers])).toBe('choice')
  expect(support([miss, { ...row, at: now, kind: 'reverse-choice' }])).toBe('guided')
  expect(support([{ ...miss, profileId: 'someone-else' }])).toBe('guided')
  expect(natureRecall(family, ctx, 'choice').options).toContain('family')
})

it('keeps the final check unaided and never gives a definition containing the answer', () => {
  expect(natureQuestion(family, 4, ctx)?.meaningHint).toBe(family.definition)
  expect(natureRecall({ ...family, definition: 'The Family next door' }, ctx).meaningHint).toBeUndefined()
  for (const q of [natureQuestion(family, NATURE_LAST, ctx)!, natureRecall(family, ctx, 'independent')]) {
    expect(q.prompt).toBe('aile')
    expect([q.context, q.meaningHint, q.hint, q.options].every(v => v === undefined)).toBe(true)
  }
})
