import { afterEach, beforeEach, expect, it } from 'vitest'
import { __setDb, db, LexoraDB } from './db'
import { exportBackup, importBackup } from './backup'
import * as repo from './repo'
import { content } from '../content'
import { meaningChoice } from '../engine/questions/generate'

beforeEach(async () => {
  __setDb(new LexoraDB('ownership'))
  await db.open()
})
afterEach(async () => { await db.delete() })

it.each(['attempts', 'reviewLogs', 'placements', 'customWords'] as const)(
  'preserves the owner of a colliding %s ID even if the incoming record is newer', async table => {
    const a = await repo.createProfile('Ada', '#111')
    const b = await repo.createProfile('Bora', '#222')
    const skill = { level: 'A1' as const, theta: 1, se: 0.5, answered: 4, correct: 0 }
    await repo.savePlacement(a.id, { overall: 'A1', skills: { vocabulary: skill, grammar: skill, reading: skill, listening: skill } })
    await repo.addCustomWord(a.id, { word: 'note', tr: 'not', level: 'A1', pos: 'noun', definition: '', categories: [], examples: [], synonyms: [], antonyms: [] })
    await repo.graduateWord(a.id, 'family', 3)
    const q = meaningChoice(content.words[0]!, { pool: content.words, lang: 'en' })
    await repo.recordAnswer(a.id, q, { correct: true, chosen: q.answer, ms: 500 }, 'review')
    const before = await exportBackup(a.id)
    const incoming = await exportBackup(b.id)
    const original = before[table][0]!
    const collision = { ...original, profileId: b.id, updatedAt: original.updatedAt + 1000 }
    const result = await importBackup({ ...incoming, [table]: [collision] })
    expect(result.written).toBe(0)
    expect(result.skipped).toBe(2)
    expect((await exportBackup(a.id))[table]).toEqual(before[table])
    expect((await exportBackup(b.id))[table]).toEqual([])
  },
)

it('keeps normal same-owner merges and independent compound keys', async () => {
  const a = await repo.createProfile('Ada', '#111')
  const b = await repo.createProfile('Bora', '#222')
  await repo.graduateWord(a.id, 'family', 3)
  await repo.graduateWord(b.id, 'family', 2)
  const file = await exportBackup(a.id)
  const row = file.reviewLogs[0]!
  const updated = { ...row, ms: 111, updatedAt: row.updatedAt + 1000 }
  expect((await importBackup({ ...file, reviewLogs: [updated] })).written).toBe(1)
  expect((await importBackup(file)).written).toBe(0)
  expect((await exportBackup(a.id)).reviewLogs).toEqual([updated])
  expect((await exportBackup(b.id)).reviewLogs[0]?.ms).toBe(0)
})
