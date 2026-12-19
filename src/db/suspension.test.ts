import { isUnfinished } from '../engine/wordSelection'
import { newWordState } from './defaults'
import { it, expect, beforeEach, afterEach } from 'vitest'
import { content } from '../content'
import { buildQuiz, examAvailability, type QuizData } from '../features/practice/presets'
import { __setDb, db, LexoraDB } from './db'
import * as repo from './repo'

beforeEach(async () => {
  __setDb(new LexoraDB('suspension'))
  await db.open()
})
afterEach(async () => { await db.delete() })

it('restores new, partly learned and scheduled states without losing progress', async () => {
  const p = await repo.createProfile('Ada', '#111')
  await repo.markIntroduced(p.id, 'family', 3)
  await repo.graduateWord(p.id, 'busy', 3)
  for (const id of ['morning', 'family', 'busy']) {
    const before = await repo.getState(p.id, id)
    await repo.setSuspended(p.id, id, true)
    expect((await repo.getState(p.id, id)).status).toBe('suspended')
    await repo.setSuspended(p.id, id, false)
    expect(await repo.getState(p.id, id)).toEqual({ ...before, updatedAt: expect.any(Number) })
  }
})

it('excludes suspended targets from practice, mixed quizzes and exam availability', async () => {
  const profile = await repo.createProfile('Bora', '#111')
  const word = content.words[0]!
  await repo.graduateWord(profile.id, word.id, 3)
  await repo.setSuspended(profile.id, word.id, true)
  const data: QuizData = {
    profile, lang: 'en', states: await repo.getStates(profile.id), words: [word],
    attempts: [{ id: 'a', profileId: profile.id, at: 1, updatedAt: 1, itemId: word.id, wordId: word.id,
      ms: 100, correct: false, skill: 'vocabulary', kind: 'meaning-choice', context: 'learn' }],
  }
  for (const query of ['skill=vocabulary', 'skill=listening', 'preset=exam&exam=recent',
    'preset=exam&exam=mostMissed', 'preset=exam&exam=mixed']) {
    expect(buildQuiz(new URLSearchParams(query), data).questions.some(q => q.wordId === word.id), query).toBe(false)
  }
  expect(examAvailability(data)).toEqual({ mostMissed: 0, recent: 0, forgetting: 0 })
  await repo.setSuspended(profile.id, word.id, false)
  data.states = await repo.getStates(profile.id)
  expect(examAvailability(data).recent).toBe(1)
  expect(buildQuiz(new URLSearchParams('preset=exam&exam=recent'), data).questions[0]?.wordId).toBe(word.id)
})

it('recognises older new-labelled rows with a saved introduction but excludes suspended rows', () => {
  const initial = newWordState('profile', 'family')
  expect(isUnfinished(initial)).toBe(false)
  const partial = { ...initial, introducedAt: 123, stage: 3 }
  expect(isUnfinished(partial)).toBe(true)
  expect(isUnfinished({ ...partial, status: 'suspended' })).toBe(false)
})
