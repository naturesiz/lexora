import { db } from './db'
import type { WordState } from './types'

/** Reuse existing attempts so leaving the session does not erase the initial FSRS rating evidence. */
export async function learningErrors(profileId: string, resumed: WordState[]) {
  const errors: Record<string, number> = {}
  const starts = new Map<string, number>()
  for (const state of resumed) {
    if (state.profileId === profileId && !state.card && state.introducedAt != null) {
      starts.set(state.wordId, state.introducedAt)
    }
  }
  if (!starts.size) return errors
  const since = Math.min(...starts.values())
  await db.attempts.where('[profileId+at]').between([profileId, since], [profileId, Infinity], true)
    .each(a => {
      if (a.context !== 'learn' || a.correct || !a.wordId) return
      const start = starts.get(a.wordId)
      if (start != null && a.at >= start) errors[a.wordId] = (errors[a.wordId] ?? 0) + 1
    })
  return errors
}
