import { db } from './db'
import type { AnswerResult, Question } from '../engine/questions/types'
import { recallRating, usableTime } from '../engine/recallPace'
import { DAY_MS } from '../lib/date'

/** Read before saving so the current answer can never corroborate itself. */
export async function reviewGrade(profileId: string, q: Question, result: AnswerResult, now = Date.now()) {
  const neutral = recallRating(result, undefined, [], now)
  if (!q.wordId || !result.correct || result.typo || !result.unassisted || !usableTime(result.ms) ||
      !['meaning-choice', 'reverse-choice', 'recall-typed'].includes(q.kind)) return neutral

  const since = now - 90 * DAY_MS
  const previous = await db.attempts.where('[profileId+wordId+at]')
    .between([profileId, q.wordId, since], [profileId, q.wordId, now], true, true).reverse().first()
  if (!previous?.correct || previous.kind !== q.kind || previous.context !== 'review' ||
      !previous.unassisted || now - previous.at < DAY_MS) return neutral
  const peers = await db.attempts.where('[profileId+kind+at]')
    .between([profileId, q.kind, since], [profileId, q.kind, now], true, true).reverse().limit(100).toArray()
  return recallRating(result, previous, peers, now)
}
