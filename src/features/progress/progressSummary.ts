import type { Attempt } from '../../db/types'
import { tallyTopics, tallyWords, type TopicTally, type WordWeakness } from '../../engine/mistakes'
import { PAIRS } from '../../engine/teachingTrial'
import { DAY_MS } from '../../lib/date'

/**
 * Totals of old answers, so Progress does not read a whole year on every visit.
 * It is only a cache: a reset or restore changes the number of old answers, and the totals are counted again.
 */
export interface ProgressSummary {
  v: 1
  /** Covers answers before this time. */
  through: number
  /** Answers covered, placement included. */
  n: number
  answered: number
  correct: number
  words: WordWeakness[]
  topics: TopicTally
  /** The few old answers that delayed-recall results are built from. */
  kept: Attempt[]
}

const TRIAL = new Set<string>(PAIRS.flat())
const keep = (a: Attempt) => a.context === 'review' && (!!a.natureReview || (a.kind === 'recall-typed' && TRIAL.has(a.wordId ?? '')))

/** Add the answers from `summary.through` up to `through`. */
export function extendSummary(summary: ProgressSummary | undefined, rows: Attempt[], through: number): ProgressSummary {
  const practice = rows.filter(a => a.context !== 'placement')
  return {
    v: 1, through,
    n: (summary?.n ?? 0) + rows.length,
    answered: (summary?.answered ?? 0) + practice.length,
    correct: (summary?.correct ?? 0) + practice.filter(a => a.correct).length,
    words: tallyWords(practice, summary?.words),
    topics: tallyTopics(practice, through, summary && { tally: summary.topics, at: summary.through }),
    kept: [...summary?.kept ?? [], ...practice.filter(keep).filter(a => {
      if (!a.natureReview || TRIAL.has(a.wordId ?? '')) return true
      const days = (Date.parse(a.natureReview.reviewed) - Date.parse(a.natureReview.learned)) / DAY_MS
      return days === 1 || days === 7
    })],
  }
}
