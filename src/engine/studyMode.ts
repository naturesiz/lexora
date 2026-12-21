import type { ProfileSettings, WordState } from '../db/types'
import { startOfDay } from '../lib/date'
import type { PlanItem } from './dailyPlan'

export const natureRoute = '/session/review?source=nature&mode=quiz'

/** Unaided days in a row after which a word may wait, when the learner chose spaced reviews. */
export const REST_AFTER = 3

/** `restUntil` is the end of today. Pass it only when the learner chose spaced reviews. */
export function naturePlan(states: WordState[], available: ReadonlyMap<string, unknown>, today: string, fresh: number, restUntil?: number) {
  const resting = (s: WordState) => restUntil !== undefined && s.natureTestDay !== today &&
    (s.natureStreak ?? 0) >= REST_AFTER && s.due >= restUntil
  const earlier = states.filter(s => s.natureDay && s.natureDay < today && s.card &&
    s.status !== 'suspended' && available.has(s.wordId) && !resting(s))
  const pending = earlier.filter(s => s.natureTestDay !== today)
    .sort((a, b) => a.natureDay!.localeCompare(b.natureDay!) || a.wordId.localeCompare(b.wordId))
  const learned = states.filter(s => s.natureDay === today).length
  const remaining = Math.min(fresh, Math.max(0, 3 - learned))
  const plan: PlanItem[] = []
  if (remaining || learned) plan.push({ kind: 'learn', reason: 'natureLearn', count: learned + remaining,
    done: learned, minutes: Math.ceil(remaining * 75 / 60) })
  if (earlier.length) plan.push({ kind: 'review', reason: 'natureReview', count: earlier.length,
    done: earlier.length - pending.length, minutes: Math.ceil(pending.length / 6) })
  return { pending, remaining, plan }
}

export function natureRest(settings: ProfileSettings, now = Date.now()): number | undefined {
  return settings.natureReview === 'spaced' ? startOfDay(startOfDay(now) + 36 * 3_600_000) : undefined
}

// Conservative cold start. Accuracy thresholds are product heuristics, not FSRS parameters.
export function adaptiveGoal(answers: { correct: boolean }[]) {
  const recent = answers.slice(-30)
  if (recent.length < 10) return 3
  const accuracy = recent.filter(a => a.correct).length / recent.length
  return accuracy < 0.65 ? 1 : accuracy < 0.8 ? 2 : accuracy < 0.9 ? 3 : 5
}
