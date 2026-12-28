import type { Category, Cefr, Word } from '../content/schema'
import type { WordState } from '../db/types'
import { clozeContext, recallTyped, type GenContext } from './questions/generate'
import type { Question } from './questions/types'
import { TRIAL_ORDER } from './teachingTrial'
import { WEEK_DAYS } from './week'
import { freshWords, rankFresh } from './wordSelection'

/** Early sessions ask for the word itself, later ones for its form in a sentence. */
export function relearnQuestion(w: Word, session: number, ctx: GenContext): Question {
  const example = w.examples.length - (session - 1)
  return (session >= 2 && clozeContext(w, { ...ctx, example: Math.max(0, example) })) || recallTyped(w, ctx)
}

/** Words the learner knows but keeps missing come first, then new ones. Trial words never change method. */
export function relearnCandidates(
  words: Word[], states: Map<string, WordState>, level: Cefr | null, focus: Category[], n: number,
): Word[] {
  const open = words.filter(w => canRelearn(w, states.get(w.id)))
  const hard = open.filter(w => (states.get(w.id)?.card?.lapses ?? 0) > 0)
    .sort((a, b) => states.get(b.id)!.card!.lapses - states.get(a.id)!.card!.lapses).slice(0, Math.floor(n / 2))
  return [...hard, ...rankFresh(freshWords(open, states), states, level, focus, n - hard.length)]
}

export function canRelearn(w: Word, s: WordState | undefined) {
  return !TRIAL_ORDER.includes(w.id) && !s?.relearn && !(s?.week && s.week.days.length < WEEK_DAYS) && s?.status !== 'suspended'
}
