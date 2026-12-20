import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { __setDb, db, LexoraDB } from '../db/db'
import { newProfile } from '../db/defaults'
import { useApp } from '../state/app'
import { App } from './App'

beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  __setDb(new LexoraDB('active-profile'))
  await db.open()
  history.replaceState(null, '', '/#/settings')
})

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  useApp.getState().setActiveProfile(null)
  await db.delete()
})

it.each([['tr-TR', 'Profil ekle'], ['en-GB', 'Add profile']])('opens the profile picker in %s without a selection', async (language, label) => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(language)
  const read = vi.spyOn(db.profiles, 'get')
  render(<App />)
  expect(await screen.findByText(label)).toBeVisible()
  expect(document.documentElement.lang).toBe(language.slice(0, 2))
  expect(read).not.toHaveBeenCalled()
})

it('shares one settings read and switches language and form state with the profile', async () => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB')
  await db.profiles.bulkAdd([
    newProfile('a', 'Ada', '#abc', { uiLang: 'en' }),
    newProfile('b', 'Bora', '#def', { uiLang: 'en' }),
  ])
  const read = vi.spyOn(db.profiles, 'get')
  const select = useApp.getState().setActiveProfile
  select('a')
  render(<App />)
  expect(await screen.findByDisplayValue('Ada', {}, { timeout: 8000 })).toBeVisible()
  expect(read.mock.calls).toEqual([['a']])
  read.mockClear()
  await act(async () => { await db.profiles.update('a', { 'settings.uiLang': 'tr' }) })
  expect(await screen.findByRole('heading', { name: 'Ayarlar' })).toBeVisible()
  expect(document.documentElement.lang).toBe('tr')
  expect(read.mock.calls).toEqual([['a']])
  act(() => select('b'))
  expect(screen.queryByDisplayValue('Ada')).toBeNull()
  expect(await screen.findByDisplayValue('Bora')).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeVisible()
  expect(document.documentElement.lang).toBe('en')
  await act(async () => { await db.profiles.delete('b') })
  expect(await screen.findByText('Add profile')).toBeVisible()
  await waitFor(() => expect(useApp.getState().activeProfileId).toBeNull())
}, 15000)
