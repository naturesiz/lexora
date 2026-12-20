import { expect, it } from 'vitest'
import { CEFR_LEVELS, content } from '../../content'
import { newProfile } from '../../db/defaults'
import { SKILLS } from '../../db/types'
import { buildDailyPlan } from '../../engine/dailyPlan'
import { planRoute } from '../today/useDashboard'
import { buildQuiz, type QuizData } from './presets'

const data: QuizData = { profile: newProfile('a', 'Ada', '#abc'), states: [], attempts: [], words: content.words, lang: 'en' }

it('opens exactly the outstanding questions for each skill at every level', () => {
  for (const skill of SKILLS) {
    for (const level of CEFR_LEVELS) {
      data.profile.level[skill] = level
      const count = skill === 'reading' ? 4 : 6
      for (const done of [0, 2, count - 1]) {
        const plan = buildDailyPlan({ dailyMinutes: 5, dueCount: 0, fadingCount: 0,
          newWordsGoal: 0, newWordsAvailable: 0, weakestSkill: skill, weakTopic: null, hasPlacement: true,
          doneToday: { reviews: 0, newWords: 0, answers: Array.from({ length: done }, () => ({ skill, context: 'practice' })) },
        })
        expect(plan[0]).toMatchObject({ count, done, skill })
        const url = planRoute(plan[0]!)
        const quiz = buildQuiz(new URLSearchParams(url.split('?')[1]), data)
        expect(quiz.questions, skill + level).toHaveLength(count - done)
        expect(quiz.questions.every(q => q.skill === skill)).toBe(true)
      }
    }
  }
})

it('passes the topic and remaining count, leaving independent practice untouched', () => {
  const topic = content.grammarItems[0]!.topic
  const url = planRoute({ kind: 'mistakes', topic, minutes: 1, count: 2, done: 1, reason: 'mistakes' })
  const quiz = buildQuiz(new URLSearchParams(url.split('?')[1]), data)
  expect(quiz.questions).toMatchObject([{ topic }])
  expect(buildQuiz(new URLSearchParams('preset=skill&skill=grammar'), data).questions).toHaveLength(8)
  expect(planRoute({ kind: 'radar', reason: 'fading', count: 7, done: 0, minutes: 2 })).toBe('/session/review?source=radar&n=7')
})
