import Dexie from 'dexie'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { content } from '../content/study'
import { recallTyped } from '../engine/questions/generate'
import { freshWords } from '../engine/wordSelection'
import { exportBackup, parseBackup } from './backup'
import { __setDb, db, LexoraDB } from './db'
import { newProfile, newWordState } from './defaults'
import { answerRelearn, getState, startRelearn, stopRelearn } from './repo'

const word = content.words.find(w => w.id === 'kitchen')!
const answer = (correct: boolean, hintUsed = false) => answerRelearn('p', recallTyped(word, { pool: content.words, lang: 'tr' }),
  { correct, hintUsed, unassisted: !hintUsed, chosen: correct ? 'kitchen' : 'x', ms: 3000 })

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 1, 12) })
  __setDb(new LexoraDB('relearn-test'))
  await db.profiles.add(newProfile('p', 'Mira', '#123'))
})
afterEach(async () => { vi.useRealTimers(); await db.delete() })

it('opens a v6 database without changing its rows', async () => {
  const old = new Dexie('relearn-v6')
  old.version(6).stores({ wordStates: '[profileId+wordId], profileId, [profileId+due], [profileId+status], updatedAt' })
  const prior = { ...newWordState('p', 'family'), natureStreak: 2, updatedAt: 5 }
  await old.table('wordStates').add(prior)
  old.close()
  await db.delete()
  __setDb(new LexoraDB('relearn-v6'))
  expect(await getState('p', 'family')).toEqual(prior)
})

it('keeps a new word out of FSRS until it is recalled without a hint, then reviews once a day', async () => {
  await startRelearn('p', 'kitchen', '  mutfak kiçi ')
  const started = await getState('p', 'kitchen')
  expect(started.relearn).toEqual({ sessions: [], cue: 'mutfak kiçi' })
  expect(freshWords([word], new Map([['kitchen', started]]))).toEqual([])
  await answer(false)
  await answer(true, true)
  expect((await getState('p', 'kitchen')).card).toBeNull()
  await answer(true)
  const learned = await getState('p', 'kitchen')
  expect(learned).toMatchObject({ status: 'review', relearn: { sessions: [{ day: '2026-12-01', first: false }] } })
  expect(learned.natureDay).toBeUndefined()

  vi.setSystemTime(new Date(2026, 11, 2, 12))
  await answer(false)
  await answer(true)
  expect((await getState('p', 'kitchen')).relearn!.sessions).toHaveLength(2)
  // Graduation, then one review. The retry after the shown answer is practice only.
  expect((await db.reviewLogs.toArray()).sort((a, b) => a.at - b.at).map(l => l.rating)).toEqual([2, 1])
  expect((await db.attempts.toArray()).filter(a => a.context === 'practice')).toHaveLength(1)

  const backup = await exportBackup('p')
  const parsed = parseBackup(JSON.stringify(backup))
  expect(parsed.ok && parsed.data.wordStates[0]!.relearn?.cue).toBe('mutfak kiçi')
  await stopRelearn('p', 'kitchen')
  expect(await getState('p', 'kitchen')).toMatchObject({ relearn: undefined, status: 'review' })
  expect(parseBackup(JSON.stringify(await exportBackup('p'))).ok).toBe(true)
})

it('does not rate a known word on its first day, right after the teaching card', async () => {
  await startRelearn('p', 'kitchen', '')
  await answer(true)
  await db.wordStates.update(['p', 'kitchen'], { relearn: { sessions: [] } })
  const { card } = await getState('p', 'kitchen')
  await answer(true)
  expect((await getState('p', 'kitchen')).card).toEqual(card)
})
