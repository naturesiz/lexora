import type { Attempt } from '../../db/types'
import { DAY_MS } from '../../lib/date'
import { MIN } from './analytics'

function summarize(rows: Map<string, Attempt>) {
  let independent = 0
  let hints = 0
  const written = new Map<string, boolean>()
  for (const [key, row] of rows) {
    if (row.kind !== 'recall-typed') continue
    const helped = row.natureReview?.hintUsed === true
    const success = !helped && row.unassisted === true && row.correct
    if (success) independent++
    if (helped) hints++
    written.set(key, success)
  }
  const typed = written.size
  return {
    written, independent, typed, hints, other: rows.size - typed,
    rate: typed >= MIN.retention ? independent / typed : null,
  }
}

export function natureRetention(profileId: string, attempts: Attempt[], now: number) {
  const first = new Map<string, Attempt>()
  const seventh = new Map<string, Attempt>()
  for (const a of attempts) {
    const review = a.natureReview
    if (!review || a.profileId !== profileId || a.context !== 'review' || !a.wordId || a.at > now) continue
    // Parse date-only keys as UTC midnights to count calendar days even across DST.
    const days = (Date.parse(review.reviewed) - Date.parse(review.learned)) / DAY_MS
    const bucket = days === 1 ? first : days === 7 ? seventh : null
    if (!bucket) continue
    const key = review.learned + ':' + a.wordId
    const prior = bucket.get(key)
    if (!prior || prior.at > a.at || (prior.at === a.at && a.id < prior.id)) bucket.set(key, a)
  }
  const { written: a, ...day1 } = summarize(first)
  const { written: b, ...day7 } = summarize(seventh)
  let paired = 0
  let before = 0
  let after = 0
  for (const [key, success] of a) {
    if (!b.has(key)) continue
    paired++
    if (success) before++
    if (b.get(key)) after++
  }
  return { day1, day7, paired, before, after }
}
