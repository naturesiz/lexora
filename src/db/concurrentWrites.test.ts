import { afterEach, beforeEach, expect, it } from 'vitest'
import { __setDb, db, LexoraDB } from './db'
import { createProfile, getState, markIntroduced, setSuspended, toggleFavorite, updateProfile } from './repo'

beforeEach(async () => {
  __setDb(new LexoraDB('concurrent-writes'))
  await db.open()
})
afterEach(async () => { await db.delete() })

it('keeps every change when a stage, a favourite and a pause are saved at once', async () => {
  const { id } = await createProfile('A', '#111')
  await Promise.all([markIntroduced(id, 'cat', 4), toggleFavorite(id, 'cat')])
  expect(await getState(id, 'cat')).toMatchObject({ stage: 4, favorite: true, status: 'learning' })
  await Promise.all([toggleFavorite(id, 'cat'), setSuspended(id, 'cat', true)])
  expect(await getState(id, 'cat')).toMatchObject({ stage: 4, favorite: false, status: 'suspended' })
})

it('keeps every setting when two are changed at once', async () => {
  const { id } = await createProfile('A', '#111')
  await Promise.all([updateProfile(id, { settings: { dailyMinutes: 45 } }), updateProfile(id, { settings: { theme: 'dark' } })])
  expect((await db.profiles.get(id))?.settings).toMatchObject({ dailyMinutes: 45, theme: 'dark' })
  await expect(updateProfile('missing', {})).rejects.toThrow('Profile not found')
})
