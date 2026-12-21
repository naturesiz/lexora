import type { WordState } from '../db/types'
import { DAY_MS } from '../lib/date'

/** Losing fewer words than this is annoying, not serious. */
export const MIN_WORDS = 10
const EVERY = 14 * DAY_MS
/** The browser may delete the data of a site it has not promised to keep. */
const EVERY_UNPROTECTED = 7 * DAY_MS
export const SNOOZE = 7 * DAY_MS

export function backupDue(x: { states: WordState[]; now: number; persisted: boolean; lastBackupAt?: number; snoozedAt?: number }): boolean {
  const learned = x.states.filter(s => s.card && s.introducedAt != null)
  if (learned.length < MIN_WORDS) return false
  if (x.snoozedAt !== undefined && x.now - x.snoozedAt < SNOOZE) return false
  // Without a backup, count from the first word.
  const since = x.lastBackupAt ?? Math.min(...learned.map(s => s.introducedAt!))
  return x.now - since >= (x.persisted ? EVERY : EVERY_UNPROTECTED)
}
