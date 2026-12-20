import type { Attempt, QuestionKind } from '../db/types'

/** Input is scoped to one profile. Practice history and the review query use opposite orders. */
export function lastWordKinds(attempts: Attempt[]) {
  const latest = new Map<string, Attempt>()
  for (const a of attempts) {
    if (!a.wordId || a.context === 'placement') continue
    const prior = latest.get(a.wordId)
    if (!prior || prior.at < a.at) latest.set(a.wordId, a)
  }
  return new Map<string, QuestionKind>(Array.from(latest, ([id, a]) => [id, a.kind]))
}
