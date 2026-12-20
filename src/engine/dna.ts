import type { DnaChannel, DnaKey, QuestionKind, WordDna } from '../db/types'

/**
 * Word DNA: four independent evidence channels per word.
 *  recognition — do you know what it means when you see it?
 *  recall      — can you produce it from Turkish/definition?
 *  listening   — do you recognise it when you hear it?
 *  usage       — can you understand/use it in a sentence?
 * Each channel keeps an exponential moving average of correctness (recent answers weigh more).
 */

export const DNA_KEYS: DnaKey[] = ['recognition', 'recall', 'listening', 'usage']
export const FULL_EVIDENCE = 3
const ALPHA = 0.35

export function emptyChannel(): DnaChannel {
  return { n: 0, correct: 0, ema: 0, lastAt: null }
}

export function emptyDna(): WordDna {
  return { recognition: emptyChannel(), recall: emptyChannel(), listening: emptyChannel(), usage: emptyChannel() }
}

export function dnaKeyForKind(kind: QuestionKind): DnaKey | null {
  switch (kind) {
    case 'meaning-choice': case 'true-false': case 'synonym': case 'antonym':
      return 'recognition'
    case 'recall-typed': case 'reverse-choice': case 'word-formation':
      return 'recall'
    case 'listening-word': case 'listening-sentence':
      return 'listening'
    case 'cloze': case 'cloze-context': case 'comprehension': case 'ordering':
      return 'usage'
    // A matching round has one aggregate verdict, not evidence about each pair.
    default:
      return null
  }
}

export function updateChannel(ch: DnaChannel, correct: boolean, now = Date.now()): DnaChannel {
  const x = correct ? 1 : 0
  return {
    n: ch.n + 1,
    correct: ch.correct + x,
    ema: ch.n === 0 ? x : ch.ema * (1 - ALPHA) + x * ALPHA,
    lastAt: now,
  }
}

export function updateDna(dna: WordDna, kind: QuestionKind, correct: boolean, now = Date.now()): WordDna {
  const key = dnaKeyForKind(kind)
  if (!key) return dna
  return { ...dna, [key]: updateChannel(dna[key], correct, now) }
}

/** Confidence-weighted channel strength 0–1 (few answers → pulled toward 0). */
export function channelStrength(ch: DnaChannel): number {
  if (ch.n === 0) return 0
  const confidence = Math.min(1, ch.n / FULL_EVIDENCE)
  return ch.ema * confidence
}
