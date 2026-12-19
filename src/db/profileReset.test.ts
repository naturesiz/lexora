import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { db, __setDb, LexoraDB } from './db'
import { exportBackup } from './backup'
import * as repo from './repo'

beforeEach(async () => {
  __setDb(new LexoraDB('reset'))
  await db.open()
})
afterEach(async () => { vi.restoreAllMocks(); await db.delete() })

async function studiedProfile() {
  const p = await repo.createProfile('Ada', '#111', { uiLang: 'en', theme: 'dark' })
  const skill = { level: 'A2' as const, theta: 2, se: 0.5, answered: 4, correct: 2 }
  await repo.savePlacement(p.id, { overall: 'A2', skills: { vocabulary: skill, grammar: skill, reading: skill, listening: skill } })
  await repo.graduateWord(p.id, 'family', 3)
  await repo.addCustomWord(p.id, { word: 'note', tr: 'not', level: 'A1', pos: 'noun', definition: '', categories: [], examples: [], synonyms: [], antonyms: [] })
  return p
}

it('clears learning and placement together while preserving settings and the other profile', async () => {
  const p = await studiedProfile()
  const other = await studiedProfile()
  const before = await exportBackup(other.id)
  await repo.clearProfileData(p.id)
  expect(await exportBackup(p.id)).toMatchObject({
    profiles: [{ ...p, updatedAt: expect.any(Number) }],
    customWords: [], attempts: [], wordStates: [], reviewLogs: [], dailyStats: [], placements: [],
  })
  expect(await exportBackup(other.id)).toEqual({ ...before, exportedAt: expect.any(Number) })
})

it('rolls back all table deletions if the final profile write fails', async () => {
  const { id } = await studiedProfile()
  const before = await exportBackup(id)
  vi.spyOn(db.profiles, 'put').mockImplementationOnce(() => { throw new Error('storage unavailable') })
  await expect(repo.clearProfileData(id)).rejects.toThrow('storage unavailable')
  expect(await exportBackup(id)).toEqual({ ...before, exportedAt: expect.any(Number) })
})
