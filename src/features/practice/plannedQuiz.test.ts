import { newCard, review } from '../../engine/fsrs'
import { expect, it } from 'vitest'
import { content } from '../../content'
import { CEFR_LEVELS } from '../../content/constants'
import { newProfile, newWordState } from '../../db/defaults'
import { SKILLS, type Attempt, type Skill } from '../../db/types'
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

it('keeps planned vocabulary on skill when listening is weakest and recall comes next', () => {
  const words = content.words.slice(0, 6)
  const states = words.map(w => {
    const state = newWordState(data.profile.id, w.id)
    state.card = review(newCard(), 3)
    state.dna.recognition = state.dna.usage = { n: 3, correct: 3, ema: 1, lastAt: 1 }
    state.dna.recall = { n: 1, correct: 1, ema: 1, lastAt: 1 }
    return state
  })
  const params = new URLSearchParams('preset=skill&skill=vocabulary&n=6')
  const { questions } = buildQuiz(params, { ...data, states, words })
  expect(questions).toHaveLength(6)
  for (const q of questions) {
    expect(q.skill).toBe('vocabulary')
    expect(['recall-typed', 'reverse-choice', 'word-formation']).toContain(q.kind)
  }
})

const answered = (itemId: string, skill: Skill, at: number): Attempt => ({ id: itemId + at, profileId: 'a', at, kind: 'reading', skill, itemId,
  correct: true, ms: 1000, context: 'practice', updatedAt: at })
const ask = (skill: Skill, attempts: Attempt[]) => buildQuiz(new URLSearchParams('preset=skill&skill=' + skill), { ...data, attempts }).questions

it('offers every passage of the level before a neighbouring level or a repeat', () => {
  for (const level of CEFR_LEVELS) {
    data.profile.level.reading = level
    const own = content.passages.filter(p => p.level === level).map(p => p.id)
    const attempts: Attempt[] = []
    const read: string[] = []
    while (read.length + 2 <= own.length) {
      const ids = [...new Set(ask('reading', attempts).map(q => q.itemId.split('#')[0]!))]
      expect(ids).toHaveLength(2)
      for (const id of ids) {
        expect(own).toContain(id)
        expect(read).not.toContain(id)
        read.push(id)
        for (const i of [0, 1]) attempts.push(answered(`${id}#${i}`, 'reading', read.length))
      }
    }
    expect(own.length).toBeGreaterThanOrEqual(6)
  }
})

it('repeats the longest unseen passages once everything near the level is read', () => {
  data.profile.level.reading = 'A1'
  const near = content.passages.filter(p => p.level === 'A1' || p.level === 'A2')
  const attempts = near.flatMap((p, n) => p.questions.map((_, i) => answered(`${p.id}#${i}`, 'reading', 100 - n)))
  const oldest = near.filter(p => p.level === 'A1').slice(-2).map(p => p.id).sort()
  expect([...new Set(ask('reading', attempts).map(q => q.itemId.split('#')[0]))].sort()).toEqual(oldest)
})

it('prefers listening items that were not heard yet', () => {
  data.profile.level.listening = 'B1'
  const own = content.listening.filter(l => l.level === 'B1').map(l => l.id)
  const heard = own.slice(0, -6)
  const ids = ask('listening', heard.map(id => answered(id, 'listening', 1))).map(q => q.itemId)
  expect(ids.sort()).toEqual(own.slice(-6).sort())
})

it('fills a grammar lesson and stops repeating a mistake once it is corrected', () => {
  for (const topic of content.grammarTopics) {
    const quiz = buildQuiz(new URLSearchParams('preset=topic&topic=' + topic.id), data)
    expect(quiz.questions, topic.id).toHaveLength(8)
    expect(topic.summaryTr, topic.id).toBeTruthy()
  }
  data.profile.level.grammar = 'B1'
  const [wrong, corrected] = content.grammarItems.filter(g => g.level === 'B1').map(g => g.id) as [string, string]
  const miss = (id: string) => ({ ...answered(id, 'grammar', 1), correct: false })
  const attempts = [answered(corrected, 'grammar', 2), miss(corrected), miss(wrong)]
  for (let i = 0; i < 20; i++) {
    const ids = ask('grammar', attempts).map(q => q.itemId)
    expect(ids[0]).toBe(wrong)
    expect(ids).not.toContain(corrected)
  }
})
