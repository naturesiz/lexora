import type { Word } from '../content/schema'
import type { DnaKey, QuestionKind, WordDna } from '../db/types'
import { channelStrength, DNA_KEYS } from './dna'
import { firstAvailable, lessonExample, type GenContext } from './questions/generate'
import type { Question } from './questions/types'
import { shuffle, type Rng } from './random'
import { RATING, type ReviewRating } from './fsrs'

/**
 * Multi-stage learning loop for NEW words. A word is not "learned" after one flashcard.
 *  0 present     — word, audio, meaning, definition, example (no question)
 *  1 recognise   — choose the meaning
 *  2 understand  — question about the example sentence
 *  3 use         — fill the blank in the example
 *  4 recall      — Turkish → English (typed)
 *  5 hear        — recognise it in a spoken sentence
 *  6 transfer    — new context, typed cloze
 * Steps of several words are interleaved (round-robin) so each repetition is spaced.
 * After the loop the word enters FSRS; later days continue with spaced reviews.
 */

/** `attempt` makes every re-queued step a new object, so the UI always sees a new step. */
export type LoopStep = { wordId: string; stage: number; recap?: boolean; attempt?: number }

export const STAGES: Array<{ key: string; kinds: string[] }> = [
  { key: 'present', kinds: [] },
  { key: 'recognise', kinds: ['meaning-choice'] },
  { key: 'understand', kinds: ['comprehension', 'true-false'] },
  { key: 'use', kinds: ['cloze', 'reverse-choice'] },
  { key: 'recall', kinds: ['recall-typed'] },
  { key: 'hear', kinds: ['listening-sentence', 'listening-word'] },
  { key: 'transfer', kinds: ['cloze-context', 'ordering'] },
]
export const LAST_STAGE = STAGES.length - 1

/** Interleave: present w1, present w2, stage1 w1, stage1 w2 … — keeps a gap between steps of the same word. */
export function buildLoopQueue(wordIds: string[], fromStage: Record<string, number> = {}, lastStage = LAST_STAGE): LoopStep[] {
  const queue: LoopStep[] = []
  for (let stage = 0; stage <= lastStage; stage++) {
    for (const wordId of wordIds) {
      const checkpoint = Math.min(lastStage, fromStage[wordId] ?? 0)
      // A new session always opens with teaching cards, even after a reload.
      if (stage === 0 && checkpoint > 0) queue.push({ wordId, stage, recap: true })
      else if (stage >= checkpoint) queue.push({ wordId, stage })
    }
  }
  return queue
}

export function questionForStep(w: Word, stage: number, ctx: GenContext): Question | null {
  const def = STAGES[stage]
  if (!def || def.kinds.length === 0) return null
  const step = def.key === 'use' || def.key === 'hear' || def.key === 'transfer' ? def.key : undefined
  return firstAvailable(w, def.kinds, { ...ctx, example: step ? lessonExample(w, step) : 0 })
}

/** Space retries with other words only. Never pass the next stage of this word. */
export function requeueFailed(queue: LoopStep[], step: LoopStep, gap = 3): LoopStep[] {
  const q = queue.slice()
  const next = q.findIndex(s => s.wordId === step.wordId)
  const index = Math.min(next < 0 ? q.length : next, Math.max(0, gap))
  q.splice(index, 0, { ...step, attempt: (step.attempt ?? 0) + 1 })
  return q
}

/** First FSRS rating after the loop, based on mistakes made during it. */
export function graduationRating(errors: number): ReviewRating {
  if (errors === 0) return RATING.good
  if (errors === 1) return RATING.hard
  return RATING.again
}

/**
 * Adaptive review question: target the weakest Word DNA channel,
 * so a word you recognise but can't produce gets recall practice.
 */
export function adaptiveReviewKinds(dna: WordDna, rng: Rng = Math.random, previous?: QuestionKind): QuestionKind[] {
  // Stable sort preserves the shuffled tie order. A weaker channel always comes first.
  const order = shuffle(DNA_KEYS, rng).sort((a, b) => channelStrength(dna[a]) - channelStrength(dna[b]))
  const byChannel: Record<DnaKey, QuestionKind[]> = {
    recognition: ['meaning-choice', 'synonym', 'true-false', 'antonym'],
    recall: ['recall-typed', 'reverse-choice', 'word-formation'],
    listening: ['listening-sentence', 'listening-word'],
    usage: ['cloze-context', 'cloze', 'comprehension', 'ordering'],
  }
  for (const key of order) {
    const kinds = shuffle(byChannel[key], rng)
    // Prefer variety, but keep repeat questions possible for comparable recall timings.
    if (previous && kinds.includes(previous) && rng() < 0.75) {
      kinds.splice(kinds.indexOf(previous), 1)
      kinds.push(previous)
    }
    byChannel[key] = kinds
  }
  return order.flatMap(k => byChannel[k])
}

/**
 * Unaided writing is the evidence that matters, so ask for it until the latest review supplied it.
 * Once it has, use the next review to check the weakest channel instead.
 */
export function reviewKinds(dna: WordDna, provenRecall: boolean, rng: Rng = Math.random, previous?: QuestionKind): QuestionKind[] {
  const kinds = adaptiveReviewKinds(dna, rng, previous)
  return provenRecall ? kinds : ['recall-typed', ...kinds.filter(k => k !== 'recall-typed')]
}
