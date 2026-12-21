import { expect, it } from 'vitest'
import { newWordState } from '../db/defaults'
import { newCard } from './fsrs'
import { adaptiveGoal, naturePlan } from './studyMode'
import { buildDailyPlan } from './dailyPlan'

const words = Array.from({ length: 45 }, (_, i) => ({
  ...newWordState('p', String(i)), card: newCard(0), status: 'review' as const,
  natureDay: i < 3 ? '2026-01-01' : '2026-01-02',
}))
const pool = new Map(words.map(w => [w.wordId, true]))

it('Nature grows from 0+3 to 3+3 to 6+3 and never caps the test at 40', () => {
  expect(naturePlan([], pool, '2026-01-01', 9).plan.map(x => x.count)).toEqual([3])
  expect(naturePlan(words.slice(0, 3), pool, '2026-01-02', 9).plan.map(x => x.count)).toEqual([3, 3])
  expect(naturePlan(words.slice(0, 6), pool, '2026-01-03', 9).plan.map(x => x.count)).toEqual([3, 6])
  expect(naturePlan(words, pool, '2026-02-01', 9).pending).toHaveLength(45)
})

it('resumes once per day and excludes suspended, missing and non-Nature words', () => {
  const result = naturePlan([{ ...words[0]!, natureTestDay: '2026-01-02' },
    { ...words[1]!, status: 'suspended' }, { ...words[2]!, wordId: 'missing' },
    { ...words[4]!, natureDay: undefined }, words[3]!], pool, '2026-01-02', 9)
  expect(result.pending).toEqual([])
  expect(result.remaining).toBe(2)
  expect(naturePlan(words.slice(0, 3), pool, '2026-01-01', 9).remaining).toBe(0)
  expect(naturePlan([], pool, '2026-01-01', 1).remaining).toBe(1)
})

it('starts small, adapts to recent answers and avoids forced words without time', () => {
  expect(adaptiveGoal([])).toBe(3)
  expect(adaptiveGoal(Array(30).fill({ correct: true }))).toBe(5)
  expect(adaptiveGoal(Array(30).fill({ correct: false }))).toBe(1)
  expect(buildDailyPlan({ dailyMinutes: 1, hasPlacement: true, newWordsAvailable: 20,
    dueCount: 0, fadingCount: 0, newWordsGoal: 3, weakestSkill: null, weakTopic: null,
    doneToday: { reviews: 0, newWords: 0, answers: [] } })).toEqual([])
})

it('offers teaching first and preserves the whole previous-day review queue', () => {
  const schedule = naturePlan(words.slice(0, 6), pool, '2026-01-03', 9)
  expect(schedule.plan.map(p => p.reason)).toEqual(['natureLearn', 'natureReview'])
  expect(schedule.pending.map(s => s.wordId)).toEqual(['0', '1', '2', '3', '4', '5'])
})
