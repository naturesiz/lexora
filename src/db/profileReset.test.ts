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
  const row = { profileId: p.id, at: 1, updatedAt: 1, ms: 1000, correct: true, kind: 'meaning-choice', skill: 'vocabulary', itemId: 'family' } as const
  await db.attempts.bulkAdd([{ ...row, id: p.id + 'a', context: 'placement' }, { ...row, id: p.id + 'b', context: 'learn' }])
  return p
}

it.each(['learning', 'placement'] as const)('resets only %s in the selected profile', async scope => {
  const p = await studiedProfile()
  const other = await studiedProfile()
  const untouched = await exportBackup(other.id)
  const before = await exportBackup(p.id)
  if (scope === 'learning') await repo.clearProfileData(p.id)
  else await repo.clearProfileData(p.id, scope)
  const learning = scope === 'learning'
  expect(await exportBackup(p.id)).toEqual({
    ...before, exportedAt: expect.any(Number),
    profiles: [{ ...(learning ? before.profiles[0] : p), updatedAt: expect.any(Number) }],
    attempts: before.attempts.filter(a => (a.context === 'placement') === learning),
    placements: learning ? before.placements : [],
    wordStates: learning ? [] : before.wordStates,
    reviewLogs: learning ? [] : before.reviewLogs,
    dailyStats: learning ? [] : before.dailyStats,
  })
  expect(await exportBackup(other.id)).toEqual({ ...untouched, exportedAt: expect.any(Number) })
})

it.each(['learning', 'placement'] as const)('rolls back %s if the final profile write fails', async scope => {
  const { id } = await studiedProfile()
  const before = await exportBackup(id)
  vi.spyOn(db.profiles, 'put').mockImplementationOnce(() => { throw new Error('storage unavailable') })
  await expect(repo.clearProfileData(id, scope)).rejects.toThrow('storage unavailable')
  expect(await exportBackup(id)).toEqual({ ...before, exportedAt: expect.any(Number) })
})
