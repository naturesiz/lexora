import type { Word } from '../content/schema'
import type { Attempt } from '../db/types'
import { DAY_MS } from '../lib/date'
import { makeT } from '../i18n'
import { firstAvailable, recallTyped, type GenContext } from './questions/generate'
import type { Question } from './questions/types'
import { fastRecallPair } from './recallPace'

export type Support = 'choice' | 'guided' | 'independent'

// Use the last two reviews only. A mistake, an interruption or a different
// exercise between them breaks the streak. Missing evidence keeps help available.
export function natureSupport(profileId: string, history: Attempt[], now: number) {
  const reviews = history.filter(a => a.profileId === profileId && a.wordId && a.context === 'review'
    && a.at <= now && a.at >= now - 90 * DAY_MS).sort((a, b) => b.at - a.at)
  const latest = new Map<string, Attempt>()
  const support = new Map<string, Support>()
  const peers = reviews.filter(a => a.kind === 'recall-typed').slice(0, 100)
  for (const a of reviews) {
    const id = a.wordId!
    if (support.has(id)) continue
    const last = latest.get(id)
    if (!last) {
      if (!a.correct) support.set(id, 'choice')
      else if (a.kind === 'recall-typed') latest.set(id, a)
      else support.set(id, 'guided')
    } else {
      const fast = a.kind === 'recall-typed' && fastRecallPair(last, a, peers, last.at)
      support.set(id, fast ? 'independent' : 'guided')
    }
  }
  return support
}

export function natureRecall(w: Word, ctx: GenContext, mode: Support = 'guided'): Question {
  if (mode === 'choice') return firstAvailable(w, ['reverse-choice', 'meaning-choice'], ctx)
  const q = recallTyped(w, ctx)
  const t = makeT(ctx.lang)
  if (mode === 'independent') {
    return { ...q, context: undefined, hint: undefined, instruction: t('nature.independent') }
  }
  const definition = w.definition.trim()
  const useful = definition && definition !== w.tr && !definition.toLowerCase().includes(w.word.toLowerCase())
  return { ...q, context: undefined, meaningHint: useful ? definition : undefined,
    hint: w.word.length > 1 ? q.hint : undefined, instruction: t('nature.guided') }
}
