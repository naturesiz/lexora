import { db } from '../../db/db'
import { topicWeaknesses, wordWeaknesses } from '../../engine/mistakes'
import { dateKey, DAY_MS, startOfDay } from '../../lib/date'
import { trialResults } from '../../engine/teachingTrial'
import { natureRetention } from './natureRetention'
import { answerAccuracy, skillAccuracy30 } from './analytics'
import { extendSummary, type ProgressSummary } from './progressSummary'

const key = (id: string) => 'progress:' + id
/** The 30-day skill figures always need the answers themselves. */
const RECENT_DAYS = 35
const EXTEND_AFTER = 7 * DAY_MS

export async function loadProgress(id: string, now = Date.now()) {
  const d = new Date(now)
  const firstMonth = dateKey(new Date(d.getFullYear(), d.getMonth() - 5, 1))
  const firstWeek = startOfDay(now) - 55 * DAY_MS
  const cutoff = startOfDay(now) - RECENT_DAYS * DAY_MS
  const between = (from: number, to: number) => db.attempts.where('[profileId+at]').between([id, from], [id, to], true, false)
  const readAttempts = async () => {
    const saved = (await db.meta.get(key(id)))?.value as ProgressSummary | undefined
    const usable = saved?.v === 1 && saved.through <= cutoff && await between(0, saved.through).count() === saved.n ? saved : undefined
    const rows = await db.attempts.where('[profileId+at]').between([id, usable?.through ?? 0], [id, Infinity], true, true).toArray()
    if (usable && cutoff - usable.through < EXTEND_AFTER) return { summary: usable, rows, stale: false }
    const old = rows.filter(a => a.at < cutoff)
    const summary = extendSummary(usable, old, cutoff)
    return { summary, rows: rows.filter(a => a.at >= cutoff), stale: summary.n > 0 }
  }
  const [states, { summary, rows, stale }, logs, stats] = await Promise.all([
    db.wordStates.where('profileId').equals(id).toArray(),
    readAttempts(),
    db.reviewLogs.where('[profileId+at]').between([id, firstWeek], [id, Infinity], true).toArray(),
    db.dailyStats.where('[profileId+date]').between([id, firstMonth], [id, '9999-12-31'], true, true).toArray(),
  ])
  // Keep lifetime accuracy and mistakes, but release the underlying answers after aggregation.
  const practice = rows.filter(a => a.context !== 'placement')
  const delayed = [...summary.kept, ...practice]
  return {
    nature: natureRetention(id, delayed, now),
    trial: trialResults(states, delayed),
    now, states, logs, stats, accuracy: answerAccuracy(practice, summary), skillAcc: skillAccuracy30(practice, now),
    missedWords: wordWeaknesses(practice, summary.words).slice(0, 5),
    missedTopics: topicWeaknesses(practice, now, { tally: summary.topics, at: summary.through }).slice(0, 3),
    /** Set when the caller should store new totals. A live query cannot write. */
    unsaved: stale ? summary : undefined,
  }
}

export async function saveSummary(id: string, summary: ProgressSummary) {
  await db.meta.put({ key: key(id), value: summary })
}
