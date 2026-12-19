import { beforeEach, afterEach, it, expect } from 'vitest'
import { __setDb, LexoraDB, db } from './db'
import { content } from '../content'
import { meaningChoice } from '../engine/questions/generate'
import { createProfile, recordAnswer, graduateWord, getState } from './repo'
import { exportBackup } from './backup'

beforeEach(async () => {
  __setDb(new LexoraDB('answer-save'))
  await db.open()
})
afterEach(async () => { await db.delete() })

it('records repeated delivery of a single question only once', async () => {
  const { id } = await createProfile('A', '#111')
  const q = meaningChoice(content.words[0]!, { pool: content.words, lang: 'en' })
  const answer = () => recordAnswer(id, q, { correct: true, ms: 10, chosen: q.answer }, 'learn')
  await Promise.all([answer(), answer()])
  const saved = await exportBackup(id)
  expect(saved.attempts).toHaveLength(1)
  expect(saved.dailyStats[0]?.answered).toBe(1)
  expect((await getState(id, content.words[0]!.id)).dna.recognition.n).toBe(1)
})

it('rolls back an answer, daily totals and card together then safely retries the same action', async () => {
  const { id } = await createProfile('A', '#111')
  const word = content.words[0]!
  const q = meaningChoice(word, { pool: content.words, lang: 'en' })
  const r = { correct: true, ms: 30, chosen: q.answer }
  const before = await exportBackup(id)
  await expect(recordAnswer(id, q, r, 'learn', async () => {
    await graduateWord(id, word.id, 3)
    throw new Error('interrupted')
  })).rejects.toThrow('interrupted')
  expect(await exportBackup(id)).toEqual({ ...before, exportedAt: expect.any(Number) })
  const retry = () => recordAnswer(id, q, r, 'learn', () => graduateWord(id, word.id, 3))
  await retry()
  await retry()
  const result = await exportBackup(id)
  expect(result.attempts).toHaveLength(1)
  expect(result.reviewLogs).toHaveLength(1)
  expect((await getState(id, word.id)).card?.reps).toBe(1)
})
