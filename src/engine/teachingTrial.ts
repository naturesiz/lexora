import type { Word } from '../content/schema'
import type { Attempt, WordState } from '../db/types'
import { DAY_MS, startOfDay } from '../lib/date'
import { isUnaidedRecall } from './gradeShadow'
import { clozeContext, comprehension, listeningSentence, listeningWord, recallTyped, type GenContext } from './questions/generate'
import type { Question } from './questions/types'
import { blankOut, splitCloze, stripBraces } from './text'

/**
 * Teaching trial: ten words use a word-specific plan, ten similar words keep the standard lesson.
 * Pairs share the part of speech and are at most two levels apart. Reviews are the same for both groups.
 */
export const PLAN = 'plan-1'
export type Technique = 'standard' | typeof PLAN

export const PAIRS = [
  ['reluctant', 'thorough'],
  ['persuade', 'complain'],
  ['dungeon', 'receipt'],
  ['avoid', 'suggest'],
  ['deliberately', 'gradually'],
  ['borrow', 'describe'],
  ['bias', 'notion'],
  ['struggle', 'achieve'],
  ['vulnerable', 'sustainable'],
  ['diminish', 'undermine'],
] as const
export type PlanId = typeof PAIRS[number][0]

/** Alternate which group goes first, so neither always gets the start of a session. */
export const TRIAL_ORDER: string[] = PAIRS.flatMap((pair, i) => i % 2 ? [pair[1], pair[0]] : [...pair])

// Personal words can share a spelling. Only bundled entries have a plan.
export function planFor(w: Word): PlanId | undefined {
  return w.id === w.word ? PAIRS.find(([id]) => id === w.id)?.[0] : undefined
}

/** A word keeps the technique it started with. Words begun before the trial have no record. */
export function techniqueFor(w: Word, state?: WordState): Technique {
  if (state?.introducedAt != null) return state.technique ?? 'standard'
  return planFor(w) ? PLAN : 'standard'
}

export const PLAN_STAGES = ['present', 'support', 'understand', 'hear', 'recall', 'transfer', 'situation'] as const

/** r e l u c t a n t → "r · l · · t · n t". Keeps the first letter and most consonants. */
export function skeleton(word: string) {
  return Array.from(word).map((c, i) => i === 0 || (i % 3 !== 1 && !/[aeiou]/i.test(c)) ? c : '·').join(' ')
}

export function planQuestion(w: Word, stage: number, ctx: GenContext, situation: string): Question | null {
  const typed = { ...recallTyped(w, ctx), hint: undefined, context: undefined }
  switch (PLAN_STAGES[stage]) {
    case 'support': return { ...typed, support: skeleton(w.word) }
    case 'understand': return comprehension(w, ctx)
    case 'hear': return listeningSentence(w, { ...ctx, example: 0 }) ?? listeningWord(w, ctx)
    case 'recall': return typed
    case 'transfer': {
      const parts = w.transfer && splitCloze(w.transfer.text)
      const q = clozeContext(w, { ...ctx, example: 1 })
      if (!w.transfer || !parts || !q) return q
      // No Turkish gloss: with it on screen the sentence would not need to be understood.
      return { ...q, prompt: blankOut(w.transfer.text), context: undefined, answer: parts.target, accept: [parts.target],
        hint: parts.target[0] + '·'.repeat(parts.target.length - 1),
        explanation: typed.explanation, audio: stripBraces(w.transfer.text), translation: w.transfer.tr }
    }
    case 'situation': return { ...typed, prompt: situation }
    default: return null
  }
}

export const WINDOWS = [[1, 7], [7, 21], [21, Infinity]] as const

/** First written test per word in each delay window. Counts only, since ten words cannot prove a difference. */
export function trialResults(states: WordState[], attempts: Attempt[]) {
  const byWord = new Map<string, Attempt[]>()
  for (const a of attempts) {
    if (a.context !== 'review' || a.kind !== 'recall-typed' || !a.wordId) continue
    const rows = byWord.get(a.wordId)
    if (rows) rows.push(a)
    else byWord.set(a.wordId, [a])
  }
  const stateById = new Map(states.map(s => [s.wordId, s]))
  const group = (ids: string[], technique: Technique) => {
    const learned = ids.flatMap(id => {
      const s = stateById.get(id)
      return s?.card && s.introducedAt != null && s.technique === technique ? [{ id, start: startOfDay(s.introducedAt) }] : []
    })
    const windows = WINDOWS.map(([from, to]) => {
      let tested = 0, recalled = 0
      for (const { id, start } of learned) {
        let first: Attempt | undefined
        for (const a of byWord.get(id) ?? []) {
          // Rounding absorbs the hour a clock change adds or removes.
          const days = Math.round((startOfDay(a.at) - start) / DAY_MS)
          if (days >= from && days < to && (!first || a.at < first.at)) first = a
        }
        if (!first) continue
        tested++
        if (isUnaidedRecall(first)) recalled++
      }
      return { tested, recalled }
    })
    return { total: ids.length, learned: learned.length, windows }
  }
  return { plan: group(PAIRS.map(p => p[0]), PLAN), standard: group(PAIRS.map(p => p[1]), 'standard') }
}
