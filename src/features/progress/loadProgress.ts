import { db } from '../../db/db'
import { topicWeaknesses, wordWeaknesses } from '../../engine/mistakes'
import { dateKey, DAY_MS, startOfDay } from '../../lib/date'
import { trialResults } from '../../engine/teachingTrial'
import { natureRetention } from './natureRetention'
import { answerAccuracy, skillAccuracy30 } from './analytics'

export async function loadProgress(id: string, now = Date.now()) {
  const d = new Date(now)
  const firstMonth = dateKey(new Date(d.getFullYear(), d.getMonth() - 5, 1))
  const firstWeek = startOfDay(now) - 55 * DAY_MS
  const [states, attempts, logs, stats] = await Promise.all([
    db.wordStates.where('profileId').equals(id).toArray(),
    db.attempts.where('profileId').equals(id).toArray(),
    db.reviewLogs.where('[profileId+at]').between([id, firstWeek], [id, Infinity], true).toArray(),
    db.dailyStats.where('[profileId+date]').between([id, firstMonth], [id, '9999-12-31'], true, true).toArray(),
  ])
  // Keep lifetime accuracy and mistakes, but release the underlying answers after aggregation.
  const practice = attempts.filter(a => a.context !== 'placement')
  return {
    nature: natureRetention(id, practice, now),
    trial: trialResults(states, practice),
    now, states, logs, stats, accuracy: answerAccuracy(practice), skillAcc: skillAccuracy30(practice, now),
    missedWords: wordWeaknesses(practice).slice(0, 5),
    missedTopics: topicWeaknesses(practice, now).slice(0, 3),
  }
}
