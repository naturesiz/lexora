import type { Attempt, QuestionKind, ReviewLogEntry } from '../db/types'
import { DAY_MS } from '../lib/date'
import { newCard, RATING, retrievability, review, type ReviewRating } from './fsrs'

/**
 * Shadow comparison of two grading rules on the learner's own history. It never changes a schedule.
 * Current rule: every correct answer can earn Good. Evidence rule: choices and assisted answers earn Hard at most.
 */

export const MIN_COMPARISONS = 30
const PAIR_MS = 5000
const PRODUCED: QuestionKind[] = ['recall-typed', 'cloze-context']

export function isUnaidedRecall(a?: Attempt) {
  return a?.kind === 'recall-typed' && a.correct && a.unassisted === true
}

/** Answers saved before assistance was tracked keep the benefit of the doubt. */
export function evidenceRating(a: Pick<Attempt, 'kind' | 'correct' | 'unassisted'>, given: ReviewRating): ReviewRating {
  if (!a.correct) return RATING.again
  if (PRODUCED.includes(a.kind) && a.unassisted !== false) return given
  return given > RATING.hard ? RATING.hard : given
}

function byWord<T extends { wordId?: string; at: number }>(rows: T[]) {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    if (!row.wordId) continue
    const group = groups.get(row.wordId)
    if (group) group.push(row)
    else groups.set(row.wordId, [row])
  }
  for (const group of groups.values()) group.sort((a, b) => a.at - b.at)
  return groups
}

function logLoss(p: number, correct: boolean) {
  const x = Math.min(1 - 1e-6, Math.max(1e-6, p))
  return -Math.log(correct ? x : 1 - x)
}

/** Replays each word under both rules. Lower loss = better prediction of the next real answer. */
export function compareGrading(attempts: Attempt[], logs: ReviewLogEntry[]) {
  const answers = byWord(attempts.filter(a => a.context === 'review'))
  let n = 0, current = 0, evidence = 0
  for (const [wordId, entries] of byWord(logs)) {
    const first = entries[0]!
    if (first.stateBefore !== 0) continue // The start is missing, so the replay would be a guess.
    const own = answers.get(wordId) ?? []
    let next = 0
    let a = review(newCard(first.at), first.rating, first.at)
    let b = a
    for (const [i, log] of entries.entries()) {
      if (i === 0) continue
      // The answer and its rating are saved in one transaction, milliseconds apart.
      while (next < own.length && own[next]!.at < log.at - PAIR_MS) next++
      const answer = next < own.length && own[next]!.at <= log.at ? own[next++] : undefined
      if (answer && log.at - entries[i - 1]!.at >= DAY_MS) {
        n++
        current += logLoss(retrievability(a, log.at) ?? 0, answer.correct)
        evidence += logLoss(retrievability(b, log.at) ?? 0, answer.correct)
      }
      a = review(a, log.rating, log.at)
      b = review(b, answer ? evidenceRating(answer, log.rating) : log.rating, log.at)
    }
  }
  return n < MIN_COMPARISONS ? { n, current: null, evidence: null } : { n, current: current / n, evidence: evidence / n }
}
