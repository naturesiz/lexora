import Dexie from 'dexie'
import { afterEach, expect, it } from 'vitest'
import { exportBackup, parseBackup } from './backup'
import { __setDb, db, LexoraDB } from './db'
import { newProfile, newWordState } from './defaults'
import { getState, markIntroduced } from './repo'

afterEach(async () => { await db.delete() })

it('keeps v4 word states, records the first technique only and round trips it', async () => {
  const old = new Dexie('technique-v5')
  old.version(4).stores({ wordStates: '[profileId+wordId], profileId, [profileId+due], [profileId+status], updatedAt' })
  const prior = { ...newWordState('p', 'reluctant'), status: 'learning' as const, stage: 3, introducedAt: 5, updatedAt: 5 }
  await old.table('wordStates').add(prior)
  old.close()
  __setDb(new LexoraDB('technique-v5'))
  await db.open()
  expect(await getState('p', 'reluctant')).toEqual(prior)

  await markIntroduced('p', 'reluctant', 4, 'plan-1')
  expect((await getState('p', 'reluctant')).technique).toBeUndefined()
  await markIntroduced('p', 'bias', 1, 'plan-1')
  await markIntroduced('p', 'bias', 2, 'standard')
  await markIntroduced('p', 'bias', 3)
  expect(await getState('p', 'bias')).toMatchObject({ stage: 3, technique: 'plan-1' })

  await db.profiles.add(newProfile('p', 'Mira', '#123'))
  const backup = await exportBackup('p')
  expect(backup.schemaVersion).toBe(5)
  const parsed = parseBackup(JSON.stringify(backup))
  expect(parsed.ok && parsed.data.wordStates.find(s => s.wordId === 'bias')?.technique).toBe('plan-1')
  expect(parseBackup(JSON.stringify({ ...backup, schemaVersion: 4 })).ok).toBe(true)
  const broken = { ...backup, wordStates: [{ ...prior, technique: 'other' }] }
  expect(parseBackup(JSON.stringify(broken)).ok).toBe(false)
})
