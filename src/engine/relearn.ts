import type { Relearn, WordState } from '../db/types'
import { DAY_MS } from '../lib/date'

/**
 * Successive relearning: write a word from memory until it succeeds once, then do the same again on later days.
 * Rawson & Dunlosky (2022): one recall in each of three spaced sessions gave 68% after a week,
 * three recalls in one session gave 26%. More than three relearning sessions added little in their setting.
 * The learner's own link (keyword method) is added because it helped recall in Qu et al. (2024).
 * The exact gaps are a product choice. The studies only support separate days.
 */
export const GAPS = [1, 3, 7] as const
export const SESSIONS = GAPS.length + 1
export const MAX_BATCH = 5
export const START_BATCH = 3
/** Below this many delayed answers a percentage would say little. */
export const MIN_DELAYED = 10

/** Calendar arithmetic on date keys, so a clock change cannot move a session. */
const dayNumber = (key: string) => Date.parse(key + 'T00:00:00Z') / DAY_MS
const addDays = (key: string, n: number) => new Date((dayNumber(key) + n) * DAY_MS).toISOString().slice(0, 10)

export const isFinished = (r: Relearn) => r.sessions.length >= SESSIONS

/** Day of the next session. Undefined before the first success and after the last one. */
export function nextDay(r: Relearn): string | undefined {
  const last = r.sessions.at(-1)
  const gap = GAPS[r.sessions.length - 1]
  return last && gap ? addDays(last.day, gap) : undefined
}

export function isRelearnDue(s: WordState, today: string): boolean {
  if (!s.relearn || s.status === 'suspended' || isFinished(s.relearn)) return false
  return (nextDay(s.relearn) ?? today) <= today
}

/** The word stays in the session until it is written without a hint. */
export function relearnAfter(r: Relearn, recalled: boolean, today: string): Relearn {
  if (!recalled) return { ...r, missed: today }
  if (isFinished(r) || r.sessions.at(-1)?.day === today) return r
  return { ...r, sessions: [...r.sessions, { day: today, first: r.missed !== today }] }
}

/** First answers on later days only. The first day follows the teaching card and proves nothing. */
export function delayedRecall(states: WordState[]) {
  const later = states.flatMap(s => s.relearn?.sessions.slice(1) ?? [])
  return { total: later.length, recalled: later.filter(x => x.first).length }
}
