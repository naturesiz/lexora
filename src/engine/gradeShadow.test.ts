import { expect, it } from 'vitest'
import type { Attempt, QuestionKind, ReviewLogEntry } from '../db/types'
import { DAY_MS } from '../lib/date'
import { compareGrading, evidenceRating, isUnaidedRecall, MIN_COMPARISONS } from './gradeShadow'

const base = { profileId: 'p', updatedAt: 1, ms: 2000 }

it.each<[QuestionKind, boolean, boolean | undefined, 1 | 2 | 3 | 4, number]>([
  ['recall-typed', true, true, 3, 3],
  ['recall-typed', true, true, 4, 4],
  ['recall-typed', true, false, 3, 2],
  ['recall-typed', true, undefined, 3, 3],
  ['cloze-context', true, true, 3, 3],
  ['reverse-choice', true, true, 4, 2],
  ['meaning-choice', true, true, 3, 2],
  ['listening-word', true, true, 3, 2],
  ['ordering', true, true, 3, 2],
  ['recall-typed', true, true, 2, 2],
  ['recall-typed', false, true, 1, 1],
  ['meaning-choice', false, true, 1, 1],
])('%s correct=%s unassisted=%s given %i counts as %i', (kind, correct, unassisted, given, expected) => {
  expect(evidenceRating({ kind, correct, unassisted }, given)).toBe(expected)
})

function history(words: number, kind: QuestionKind, lastCorrect: boolean) {
  const attempts: Attempt[] = []
  const logs: ReviewLogEntry[] = []
  for (let i = 0; i < words; i++) {
    const wordId = 'w' + i
    logs.push({ ...base, id: wordId + 'g', wordId, at: 1000, rating: 3, stateBefore: 0, retrievability: null })
    ;[2, 12].forEach((day, k) => {
      const at = day * DAY_MS
      const correct = k === 0 || lastCorrect
      attempts.push({ ...base, id: wordId + k, wordId, itemId: wordId, at, kind, skill: 'vocabulary', correct, unassisted: true, context: 'review' })
      logs.push({ ...base, id: wordId + 'r' + k, wordId, at: at + 5, rating: correct ? 3 : 1, stateBefore: 2, retrievability: 0.9 })
    })
  }
  return [attempts, logs] as const
}

it('prefers the evidence rule when recognised words are later forgotten', () => {
  const r = compareGrading(...history(20, 'meaning-choice', false))
  expect(r.n).toBe(40)
  expect(r.evidence!).toBeLessThan(r.current!)
})

it('prefers the current rule when they are remembered and sees no difference for unaided writing', () => {
  const choice = compareGrading(...history(20, 'meaning-choice', true))
  expect(choice.evidence!).toBeGreaterThan(choice.current!)
  const typed = compareGrading(...history(20, 'recall-typed', false))
  expect(typed.evidence).toBe(typed.current)
})

it('withholds a verdict on thin data and skips words without a recorded start', () => {
  const [attempts, logs] = history(14, 'meaning-choice', true)
  expect(compareGrading(attempts, logs)).toEqual({ n: 28, current: null, evidence: null })
  expect(28).toBeLessThan(MIN_COMPARISONS)
  expect(compareGrading(attempts, logs.filter(l => l.stateBefore !== 0)).n).toBe(0)
})

it('counts only correct, unassisted writing as unaided recall', () => {
  const [[a]] = history(1, 'recall-typed', true)
  expect(isUnaidedRecall(a)).toBe(true)
  for (const patch of [{ correct: false }, { unassisted: false }, { unassisted: undefined }, { kind: 'reverse-choice' as const }]) {
    expect(isUnaidedRecall({ ...a!, ...patch })).toBe(false)
  }
  expect(isUnaidedRecall(undefined)).toBe(false)
})
