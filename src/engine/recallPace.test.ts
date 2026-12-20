import { expect, it } from 'vitest'
import type { Attempt } from '../db/types'
import { DAY_MS } from '../lib/date'
import { recallRating } from './recallPace'

const now = 10 * DAY_MS
const last: Attempt = { id: 'last', wordId: 'cat', profileId: 'p', itemId: 'cat', skill: 'vocabulary',
  kind: 'reverse-choice', correct: true, context: 'review', unassisted: true, at: now - DAY_MS, updatedAt: now, ms: 1500 }
const answer = { chosen: 'cat', correct: true, ms: 1600, unassisted: true }
const peers = Array.from({ length: 8 }, (_, i) => ({ ...last, wordId: String(i), ms: 3000 + i * 100 }))

it('uses the learner’s own recent pace and requires corroboration', () => {
  expect(recallRating(answer, last, peers, now)).toBe(4)
  expect(recallRating(answer, last, peers.map(p => ({ ...p, ms: 1200 })), now)).toBe(3)
  expect(recallRating(answer, undefined, peers, now)).toBe(3)
  expect(recallRating(answer, last, peers.slice(1), now)).toBe(3)
  expect(recallRating(answer, last, peers.map(p => ({ ...p, wordId: 'dog' })), now)).toBe(3)
  expect(recallRating(answer, last, peers.map(p => ({ ...p, profileId: 'other' })), now)).toBe(3)
  expect(recallRating(answer, last, peers.map(p => ({ ...p, kind: 'meaning-choice' })), now)).toBe(3)
})

it('does not penalize slow correct recall or upgrade guesses, interruptions, hints and errors', () => {
  for (const ms of [20, 499, 3200, 17000, 90000, NaN]) {
    expect(recallRating({ ...answer, ms }, last, peers, now)).toBe(3)
  }
  expect(recallRating({ ...answer, correct: false }, last, peers, now)).toBe(1)
  expect(recallRating({ ...answer, typo: true }, last, peers, now)).toBe(2)
  expect(recallRating({ ...answer, unassisted: false }, last, peers, now)).toBe(3)
  for (const patch of [{ correct: false }, { ms: 4500 }, { unassisted: undefined }, { at: now - 1000 }]) {
    expect(recallRating(answer, { ...last, ...patch }, peers, now)).toBe(3)
  }
})
