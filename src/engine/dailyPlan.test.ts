import { expect, it } from 'vitest'
import { buildDailyPlan, planMinutes, type PlanInput } from './dailyPlan'
import { plannedRadar } from './memoryRadar'
import { newWordState } from '../db/defaults'
import { examResult, expired } from './sessionResults'

const base: PlanInput = {
  dailyMinutes: 5, newWordsGoal: 8, newWordsAvailable: 100, dueCount: 30, fadingCount: 0,
  weakestSkill: 'grammar', weakTopic: null, hasPlacement: true,
  doneToday: { reviews: 0, newWords: 0, answers: [] },
}

it('keeps the five-minute audit case and rounded task estimates in budget', () => {
  expect(buildDailyPlan(base)).toMatchObject([{ kind: 'review', count: 30, minutes: 5 }])
  for (let dailyMinutes = 5; dailyMinutes <= 45; dailyMinutes++) {
    for (const dueCount of [0, 1, 17, 30, 40, 41, 80, 81]) {
      for (const hasPlacement of [true, false]) {
        const plan = buildDailyPlan({ ...base, dailyMinutes, dueCount, hasPlacement, fadingCount: 10 })
        expect(planMinutes(plan)).toBeLessThanOrEqual(dailyMinutes)
      }
    }
  }
  const goal = (dueCount: number) => buildDailyPlan({ ...base, dailyMinutes: 45, dueCount })
    .find(i => i.kind === 'learn')?.count
  expect([40, 41, 80, 81].map(goal)).toEqual([8, 4, 4, undefined])
})

it('only credits matching skills and grammar topics outside placement', () => {
  const input: PlanInput = { ...base, dueCount: 0, newWordsGoal: 0,
    doneToday: { ...base.doneToday, answers: [
      { skill: 'grammar', topic: 'past', context: 'practice' },
      { skill: 'grammar', topic: 'present', context: 'exam' },
      { skill: 'grammar', topic: 'past', context: 'placement' },
      { skill: 'vocabulary', context: 'learn' },
      { skill: 'reading', context: 'practice' },
      ...Array.from({ length: 6 }, () => ({ skill: 'listening', context: 'practice' } as const)),
    ] } }
  for (const weakestSkill of ['grammar', 'listening', 'reading', 'vocabulary'] as const) {
    const expected = { grammar: 2, listening: 6, reading: 1, vocabulary: 1 }
    expect(buildDailyPlan({ ...input, weakestSkill })[0]?.done).toBe(expected[weakestSkill])
  }
  expect(buildDailyPlan({ ...input, weakTopic: 'past', topicAvailable: 3 })[0])
    .toMatchObject({ count: 3, done: 1, topic: 'past' })
})

it('excludes due, missing and safe cards from early reviews', () => {
  const states = new Map(['due', 'next', 'safe'].map((id, i) => [id, { ...newWordState('a', id), due: 10 + i }]))
  const radar = ['due', 'next', 'safe', 'missing'].map(wordId => ({
    wordId, r: 0.8, priority: 1, stability: 1, zone: wordId === 'safe' ? 'safe' as const : 'fading' as const,
  }))
  expect(plannedRadar(radar, states, 10).map(x => x.wordId)).toEqual(['next'])
})

it('counts blanks in exam scores and closes exactly at the deadline', () => {
  expect(examResult(20, [])).toMatchObject({ score: 0, blank: 20, wrong: 0 })
  expect(examResult(20, [true])).toMatchObject({ score: 5, answered: 1, blank: 19 })
  expect(examResult(2, [true, false])).toMatchObject({ score: 50, wrong: 1, blank: 0 })
  expect([999, 1000, 1001].map(t => expired(1000, t))).toEqual([false, true, true])
  expect(expired(null, 1001)).toBe(false)
})
