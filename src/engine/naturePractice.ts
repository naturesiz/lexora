import type { Word } from '../content/schema'
import { makeT } from '../i18n'
import { LAST_STAGE, questionForStep } from './learningLoop'
import { ordering, recallTyped, type GenContext } from './questions/generate'
import type { Question } from './questions/types'
import { natureRecall } from './natureReview'
import { tokenize } from './text'

export const LINK_STAGE = LAST_STAGE + 1
export const NATURE_LAST = LINK_STAGE + 1

// Reuse only authored examples and whole words, never an accidental substring.
export function memoryLink(w: Word) {
  if (w.pos === 'verb' || w.pos === 'phrase') {
    const sentence = w.examples.find(e => {
      const n = tokenize(e).length
      return n >= 4 && n <= 12
    })
    if (sentence) return { kind: 'action', text: tokenize(sentence).join(' ') } as const
  }
  const opposite = w.antonyms[0]?.trim()
  if (w.pos === 'adjective' && opposite && opposite.toLowerCase() !== w.word.toLowerCase()) {
    return { kind: 'contrast', text: opposite } as const
  }
  for (const phrase of w.collocations) {
    const tokens = phrase.trim().split(/\s+/)
    const hits = tokens.filter(token => token.toLowerCase() === w.word.toLowerCase())
    if (tokens.length > 1 && hits.length === 1) {
      return { kind: 'phrase', text: phrase, blank: tokens.map(t => t === hits[0] ? '_____' : t).join(' ') } as const
    }
  }
  return { kind: 'meaning', text: w.definition } as const
}

export function natureQuestion(w: Word, stage: number, ctx: GenContext): Question | null {
  if (stage === 4) return natureRecall(w, ctx)
  if (stage <= LAST_STAGE) return questionForStep(w, stage, ctx)
  const t = makeT(ctx.lang)
  const q = recallTyped(w, ctx)
  if (stage === NATURE_LAST) {
    return { ...q, instruction: t('nature.write'), hint: undefined, context: undefined, exactSpelling: true }
  }
  const link = memoryLink(w)
  if (link.kind === 'action') {
    const order = ordering(w, { ...ctx, example: 0 })
    if (order) return { ...order, instruction: t('nature.rebuild'), context: order.translation }
  }
  if (link.kind === 'contrast') {
    return { ...q, instruction: t('nature.opposite'), prompt: link.text, context: w.tr }
  }
  if (link.kind === 'phrase') {
    return { ...q, kind: 'cloze-context', instruction: t('nature.complete'), prompt: link.blank,
      context: w.tr, explanation: link.text + ' · ' + q.explanation }
  }
  return { ...q, prompt: w.definition, context: undefined, instruction: t('nature.define') }
}
