import Dexie from 'dexie'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { content } from '../content/study'
import { meaningChoice, recallTyped } from '../engine/questions/generate'
import { activeWeek } from '../engine/week'
import { freshWords } from '../engine/wordSelection'
import { exportBackup, parseBackup } from './backup'
import { __setDb, db, LexoraDB } from './db'
import { newProfile, newWordState } from './defaults'
import { answerWeek, finishWeekDay, getState, getStates, startWeek, stopWeek } from './repo'

const ids = ['key', 'garden', 'dark']
const group = ids.join('+')
const ctx = { pool: content.words, lang: 'tr' as const }
const write = (id: string, correct = true, hintUsed = false) => answerWeek('p', recallTyped(content.wordById.get(id)!, ctx),
  { correct, hintUsed, unassisted: !hintUsed, chosen: 'x', ms: 3000 }, true)
const contexts = async () => (await db.attempts.toArray()).map(a => a.context).sort()

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 1, 12) })
  __setDb(new LexoraDB('week-test'))
  await db.profiles.add(newProfile('p', 'Mira', '#123'))
})
afterEach(async () => { vi.useRealTimers(); await db.delete() })

it('opens a v7 database without changing its rows', async () => {
  const old = new Dexie('week-v7')
  old.version(7).stores({ wordStates: '[profileId+wordId], profileId, [profileId+due], [profileId+status], updatedAt' })
  const prior = { ...newWordState('p', 'family'), relearn: { sessions: [] }, updatedAt: 5 }
  await old.table('wordStates').add(prior)
  old.close()
  await db.delete()
  __setDb(new LexoraDB('week-v7'))
  expect(await getState('p', 'family')).toEqual(prior)
})

it('teaches on day one, reviews each word once on day two and survives a backup', async () => {
  await startWeek('p', group)
  expect(freshWords(ids.map(id => content.wordById.get(id)!), new Map((await getStates('p')).map(s => [s.wordId, s])))).toEqual([])
  await write('key', false)
  await write('key', true, true)
  expect((await getState('p', 'key')).card).toBeNull()
  for (const id of ids) await write(id)
  await finishWeekDay('p', group)
  await finishWeekDay('p', group)
  expect((await getState('p', 'key')).week).toMatchObject({ days: [{ day: '2026-12-01', first: false }] })
  expect((await db.reviewLogs.toArray()).map(l => l.rating).sort()).toEqual([2, 3, 3])

  vi.setSystemTime(new Date(2026, 11, 2, 12))
  const before = (await contexts()).length
  await write('key', false)
  await write('key')
  await write('garden')
  await write('dark')
  // An exercise after the text is practice and never moves the schedule.
  const { card } = await getState('p', 'dark')
  await answerWeek('p', meaningChoice(content.wordById.get('dark')!, ctx), { correct: false, chosen: 'x', ms: 900 }, false)
  expect((await getState('p', 'dark')).card).toEqual(card)
  await finishWeekDay('p', group)
  expect((await contexts()).length - before).toBe(5)
  expect((await contexts()).filter(c => c === 'review')).toHaveLength(3)
  expect(activeWeek(await getStates('p'), '2026-12-02')).toMatchObject({ done: 2, today: true })
  expect((await getState('p', 'dark')).week!.days[1]).toEqual({ day: '2026-12-02', first: true })

  const parsed = parseBackup(JSON.stringify(await exportBackup('p')))
  expect(parsed.ok && parsed.data.wordStates.find(s => s.wordId === 'key')!.week!.days).toHaveLength(2)
  await stopWeek('p', group)
  expect(await getState('p', 'key')).toMatchObject({ week: undefined, status: 'review' })
  expect(parseBackup(JSON.stringify(await exportBackup('p'))).ok).toBe(true)
})

it('keeps a session that runs past midnight on the day it started', async () => {
  await startWeek('p', group)
  for (const id of ids) await write(id)
  vi.setSystemTime(new Date(2026, 11, 2, 0, 5))
  await finishWeekDay('p', group, '2026-12-01')
  expect(activeWeek(await getStates('p'), '2026-12-02')).toMatchObject({ done: 1, today: false })
})
