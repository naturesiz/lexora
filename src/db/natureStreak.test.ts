import Dexie from 'dexie'
import { afterEach, expect, it, vi } from 'vitest'
import { review as fsrsReview, newCard } from '../engine/fsrs'
import { naturePlan, natureRest, REST_AFTER } from '../engine/studyMode'
import { DAY_MS, dateKey } from '../lib/date'
import { exportBackup, parseBackup } from './backup'
import { getBackupRecord, markBackedUp, snoozeBackup } from './backupRecord'
import { __setDb, db, LexoraDB } from './db'
import { newProfile, newWordState } from './defaults'
import { deleteProfile, getState, reviewWord } from './repo'

afterEach(async () => { vi.useRealTimers(); await db.delete() })
const start = new Date(2026, 0, 5, 10).getTime()

async function open(name: string) {
  __setDb(new LexoraDB(name))
  await db.open()
  vi.useFakeTimers({ toFake: ['Date'], now: start })
}
const learned = (wordId: string, day = start) => {
  const card = fsrsReview(newCard(day), 3, day)
  return { ...newWordState('p', wordId), status: 'review' as const, stage: 7, card, due: card.due, introducedAt: day, natureDay: dateKey(day), updatedAt: day }
}

it('keeps v5 word states and backs the streak up', async () => {
  const old = new Dexie('streak-v6')
  old.version(5).stores({ wordStates: '[profileId+wordId], profileId, [profileId+due], [profileId+status], updatedAt' })
  await old.table('wordStates').add(learned('family'))
  old.close()
  await open('streak-v6')
  expect(await getState('p', 'family')).toEqual(learned('family'))
  expect((await getState('p', 'family')).natureStreak).toBeUndefined()
  vi.setSystemTime(start + DAY_MS)
  await reviewWord('p', 'family', 3, 1000, true, true)
  await db.profiles.add({ ...newProfile('p', 'Mira', '#123') })
  const parsed = parseBackup(JSON.stringify(await exportBackup('p')))
  expect(parsed.ok && parsed.data.wordStates[0]?.natureStreak).toBe(1)
})

it('counts unaided days once each and starts again after help or a mistake', async () => {
  await open('streak-count')
  await db.wordStates.add(learned('family'))
  const day = async (n: number, unaided: boolean) => {
    vi.setSystemTime(start + n * DAY_MS)
    return (await reviewWord('p', 'family', unaided ? 3 : 1, 1000, true, unaided)).natureStreak
  }
  expect(await day(1, true)).toBe(1)
  expect(await day(1, true)).toBe(1)
  expect(await day(2, true)).toBe(2)
  expect(await day(3, false)).toBe(0)
  expect(await day(4, true)).toBe(1)
  // Reviews outside the Nature list are not evidence for it.
  vi.setSystemTime(start + 5 * DAY_MS)
  expect((await reviewWord('p', 'family', 3, 1000)).natureStreak).toBe(1)
})

it('rests a proven word only when the learner chose spaced reviews, until its date', () => {
  const now = start + 4 * DAY_MS
  const rest = natureRest({ ...newProfile('p', 'M', '#1').settings, natureReview: 'spaced' }, now)!
  expect(natureRest(newProfile('p', 'M', '#1').settings, now)).toBeUndefined()
  const base = { ...learned('family'), natureTestDay: dateKey(now - DAY_MS) }
  const later = { ...base, natureStreak: REST_AFTER, due: now + 5 * DAY_MS }
  const pending = (s: typeof later, until?: number) => naturePlan([s], new Map([['family', 1]]), dateKey(now), 0, until).pending.length
  expect(pending(later)).toBe(1)
  expect(pending(later, rest)).toBe(0)
  expect(pending({ ...later, natureStreak: 2 }, rest)).toBe(1)
  expect(pending({ ...later, due: now + 3_600_000 }, rest)).toBe(1)
})

it('keeps a year of Nature study short with spaced reviews and leaves the daily default alone', () => {
  const run = (spaced: boolean) => {
    const states: ReturnType<typeof learned>[] = []
    let load = 0
    for (let d = 0; d < 365; d++) {
      const now = start + d * DAY_MS
      const pool = new Map(states.map(s => [s.wordId, 1]))
      const { pending } = naturePlan(states, pool, dateKey(now), 0, natureRest({ ...newProfile('p', 'M', '#1').settings, natureReview: spaced ? 'spaced' : 'daily' }, now))
      for (const s of pending as typeof states) {
        s.natureStreak = (s.natureStreak ?? 0) + 1
        s.natureTestDay = dateKey(now)
        // The daily plan ignores the date, and scheduling 200,000 reviews is slow.
        if (spaced) s.due = (s.card = fsrsReview(s.card, 3, now)).due
      }
      load = pending.length
      for (let i = 0; i < 3; i++) states.push(learned(d + '-' + i, now))
    }
    return load
  }
  expect(run(false)).toBe(1092)
  const spaced = run(true)
  expect(spaced).toBeGreaterThan(8)
  expect(spaced).toBeLessThan(120)
})

it('remembers backups per profile on this device only and forgets them with the profile', async () => {
  await open('backup-record')
  await db.profiles.bulkAdd([newProfile('p', 'Mira', '#123'), newProfile('q', 'Ada', '#123')])
  expect(await getBackupRecord('p')).toEqual({})
  await markBackedUp(['p', 'q'], 5)
  await snoozeBackup('p', 9)
  expect(await getBackupRecord('p')).toEqual({ lastBackupAt: 5, snoozedAt: 9 })
  expect(JSON.stringify(await exportBackup())).not.toContain('lastBackupAt')
  await deleteProfile('p')
  expect(await getBackupRecord('p')).toEqual({})
  expect(await getBackupRecord('q')).toEqual({ lastBackupAt: 5 })
})
