import type { WordState } from '../db/types'
import { channelStrength } from './dna'
import { retrievability } from './fsrs'

/**
 * Learning Score (0–100): "how well do you KNOW this word overall?"
 * Explainable sum of five parts. Distinct from FSRS recall probability ("will you remember it right now?").
 *
 *   recognition  20  — meaning recognition accuracy (Word DNA)
 *   recall       25  — active production accuracy
 *   listening    15  — recognising it by ear
 *   usage        20  — understanding/using it in context
 *   retention    20  — memory stability from FSRS (log-scaled; 60+ days ≈ full)
 */
export const SCORE_WEIGHTS = { recognition: 20, recall: 25, listening: 15, usage: 20, retention: 20 } as const
export type ScorePart = keyof typeof SCORE_WEIGHTS

export interface LearningScore {
  score: number
  parts: Record<ScorePart, number>
  recallProbability: number | null
}

export function stabilityStrength(stabilityDays: number): number {
  if (stabilityDays <= 0) return 0
  return Math.min(1, Math.log1p(stabilityDays) / Math.log1p(60))
}

export function learningScore(state: Pick<WordState, 'dna' | 'card'>, now = Date.now()): LearningScore {
  const parts = {
    recognition: SCORE_WEIGHTS.recognition * channelStrength(state.dna.recognition),
    recall: SCORE_WEIGHTS.recall * channelStrength(state.dna.recall),
    listening: SCORE_WEIGHTS.listening * channelStrength(state.dna.listening),
    usage: SCORE_WEIGHTS.usage * channelStrength(state.dna.usage),
    retention: SCORE_WEIGHTS.retention * (state.card && state.card.reps > 0 ? stabilityStrength(state.card.stability) : 0),
  }
  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0))
  return { score: Math.max(0, Math.min(100, score)), parts, recallProbability: retrievability(state.card, now) }
}

export type MasteryBand = 'new' | 'fragile' | 'developing' | 'solid' | 'mastered'

export function masteryBand(score: number): MasteryBand {
  if (score <= 0) return 'new'
  if (score < 35) return 'fragile'
  if (score < 60) return 'developing'
  if (score < 85) return 'solid'
  return 'mastered'
}
