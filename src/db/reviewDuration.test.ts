import { afterEach, beforeEach, expect, it } from 'vitest'
import { db, __setDb, LexoraDB } from './db'
import * as repo from './repo'
import { content } from '../content'
import { meaningChoice } from '../engine/questions/generate'

beforeEach(async () => {
  __setDb(new LexoraDB('duration'))
  await db.open()
})
afterEach(async () => { await db.delete() })

it.each([[5000, 7000, 7000], [59000, 80000, 60000]])(
  'counts one quiz interval (answer %i ms, continue %i ms)', async (ms, elapsed, expected) => {
    const { id } = await repo.createProfile('Ada', '#111')
    const word = content.words[0]!
    const q = meaningChoice(word, { pool: content.words, lang: 'en' })
    await repo.graduateWord(id, word.id, 3)
    await repo.recordAnswer(id, q, { correct: true, chosen: q.answer, ms }, 'review')
    await repo.reviewWord(id, word.id, 3, elapsed)
    const stats = await db.dailyStats.where('profileId').equals(id).toArray()
    expect(stats.reduce((sum, day) => sum + day.activeMs, 0)).toBe(expected)
    expect(stats.reduce((sum, day) => sum + day.answered, 0)).toBe(1)
    expect(stats.reduce((sum, day) => sum + day.reviews, 0)).toBe(1)
    expect((await db.attempts.where('profileId').equals(id).first())?.ms).toBe(ms)
    expect((await repo.getState(id, word.id)).dna.recognition.n).toBe(1)
  },
)

it('keeps standalone flashcard and practice time additive', async () => {
  const { id } = await repo.createProfile('Ada', '#111')
  const word = content.words[0]!
  const q = meaningChoice(word, { pool: content.words, lang: 'en' })
  await repo.graduateWord(id, word.id, 3)
  await repo.reviewWord(id, word.id, 2, 4000)
  await repo.recordAnswer(id, q, { correct: false, chosen: '', ms: 3200 }, 'practice')
  const stats = await db.dailyStats.where('profileId').equals(id).toArray()
  expect(stats.reduce((sum, day) => sum + day.activeMs, 0)).toBe(7200)
})
