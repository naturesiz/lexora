import type { Attempt } from '../db/types'
import { DAY_MS } from '../lib/date'
import { RATING, type ReviewRating } from './fsrs'
import type { AnswerResult } from './questions/types'

// Compare only short vocabulary prompts. Passage length and audio duration confound timing.
export function usableTime(ms: number) {
  return Number.isFinite(ms) && ms >= 500 && ms <= 60_000
}

export function recallRating(
  answer: AnswerResult, previous: Attempt | undefined, peers: Attempt[], now: number,
): ReviewRating {
  if (!answer.correct) return RATING.again
  if (answer.typo) return RATING.hard
  return fastRecallPair(answer, previous, peers, now) ? RATING.easy : RATING.good
}

export function fastRecallPair(answer: Pick<AnswerResult, 'correct' | 'unassisted' | 'ms'>,
  previous: Attempt | undefined, peers: Attempt[], now: number) {
  if (!answer.correct || !answer.unassisted || !usableTime(answer.ms) || !previous?.correct || !previous.unassisted ||
      previous.context !== 'review' || !usableTime(previous.ms) || now - previous.at < DAY_MS) return false

  const samples = peers.filter(a => a.wordId && a.wordId !== previous.wordId && a.kind === previous.kind &&
    a.profileId === previous.profileId && a.context === 'review' && a.correct && a.unassisted && usableTime(a.ms))
  if (samples.length < 8 || new Set(samples.map(a => a.wordId)).size < 4) return false

  // Empirical lower quartile, recalculated as the learner's pace changes. Ties are neutral.
  const times = samples.map(a => a.ms).sort((a, b) => a - b)
  const fast = times[Math.floor(times.length / 4)]!
  return Math.max(previous.ms, answer.ms) < fast
}
