import type { Attempt } from '../../db/types'
import { natureRetention } from './natureRetention'

const row: Attempt = {
  id: 'a', at: 2, updatedAt: 2, profileId: 'p', wordId: 'cat', itemId: 'cat', kind: 'recall-typed',
  context: 'review', skill: 'vocabulary', correct: true, unassisted: true, ms: 1234,
  natureReview: { learned: '2026-03-28', reviewed: '2026-03-29', hintUsed: false },
}
const week = { ...row, natureReview: { ...row.natureReview!, reviewed: '2026-04-04' } }

it('compares only matched written words and counts the earliest test even after a successful retry', () => {
  const result = natureRetention('p', [
    week, row, { ...row, at: 1, correct: false },
    { ...week, wordId: 'dog', kind: 'reverse-choice' },
    { ...row, wordId: 'dog', natureReview: { ...row.natureReview!, hintUsed: true }, unassisted: false },
    { ...week, wordId: 'bird', unassisted: false },
  ], 3)
  expect(result).toEqual({
    day1: { typed: 2, independent: 0, hints: 1, other: 0, rate: null },
    day7: { typed: 2, independent: 1, hints: 0, other: 1, rate: null },
    paired: 1, before: 0, after: 1,
  })
})

it('ignores legacy, other profiles, skipped windows, future saves and unrelated practice', () => {
  expect(natureRetention('p', [
    { ...row, natureReview: undefined }, { ...row, context: 'practice' },
    { ...week, profileId: 'q' }, { ...row, at: 4 },
    { ...row, natureReview: { ...row.natureReview!, reviewed: '2026-03-30' } },
  ], 3)).toEqual(natureRetention('p', [], 3))
})

it('waits for ten written tests in each window and never pairs a later learning cycle', () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({ ...row, wordId: String(i), correct: i < 7 }))
  expect(natureRetention('p', rows.slice(1), 3).day1.rate).toBeNull()
  const data = natureRetention('p', [...rows, { ...week, wordId: '0',
    natureReview: { learned: '2026-12-31', reviewed: '2027-01-07', hintUsed: false } }], 3)
  expect(data.day1.rate).toBe(0.7)
  expect(data.day7.rate).toBeNull()
  expect(data.day7.typed).toBe(1)
  expect(data.paired).toBe(0)
})
