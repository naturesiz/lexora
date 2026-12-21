import { expect, it } from 'vitest'
import { newWordState } from '../db/defaults'
import { DAY_MS } from '../lib/date'
import { backupDue } from './backupReminder'
import { newCard } from './fsrs'

const now = 100 * DAY_MS
const learned = (n: number, day: number) => Array.from({ length: n }, (_, i) => ({ ...newWordState('p', String(i)), card: newCard(0), introducedAt: day * DAY_MS }))

it('reminds after two weeks, or one week when the browser may delete the data', () => {
  const states = learned(10, 1)
  expect(backupDue({ states, now, persisted: true, lastBackupAt: now - 13 * DAY_MS })).toBe(false)
  expect(backupDue({ states, now, persisted: true, lastBackupAt: now - 14 * DAY_MS })).toBe(true)
  expect(backupDue({ states, now, persisted: false, lastBackupAt: now - 6 * DAY_MS })).toBe(false)
  expect(backupDue({ states, now, persisted: false, lastBackupAt: now - 7 * DAY_MS })).toBe(true)
})

it('counts from the first word without a backup, waits for ten words and respects "later"', () => {
  expect(backupDue({ states: learned(10, 90), now, persisted: true })).toBe(false)
  expect(backupDue({ states: learned(10, 86), now, persisted: true })).toBe(true)
  expect(backupDue({ states: learned(9, 1), now, persisted: false })).toBe(false)
  expect(backupDue({ states: learned(10, 1), now, persisted: true, snoozedAt: now - 6 * DAY_MS })).toBe(false)
  expect(backupDue({ states: learned(10, 1), now, persisted: true, snoozedAt: now - 7 * DAY_MS })).toBe(true)
})
