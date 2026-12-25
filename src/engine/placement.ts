import type { Cefr } from '../content/schema'
import { CEFR_LEVELS } from '../content/constants'
import type { Skill } from '../db/types'

/**
 * Adaptive placement test — a small Rasch/IRT model with EAP estimation.
 * Each item has difficulty b = CEFR index + 1 (A1 = 1 … C2 = 6).
 * P(correct | θ) = c + (1 − c) · σ(a(θ − b)),  c = guessing (1 / options).
 * After each answer we update the posterior over θ on a grid and pick the next item whose
 * difficulty is closest to the current estimate — so questions get harder or easier.
 * The result is an ESTIMATE for personalisation, not a certified CEFR level.
 */

export const DISCRIMINATION = 1.6
const GRID: number[] = Array.from({ length: 61 }, (_, i) => 0.5 + i * 0.1)
const PRIOR_MEAN = 2.8
const PRIOR_SD = 1.4

export interface Response { b: number; correct: boolean; guess: number }

export function difficultyOf(level: Cefr): number {
  return CEFR_LEVELS.indexOf(level) + 1
}

export function pCorrect(theta: number, b: number, guess: number): number {
  return guess + (1 - guess) / (1 + Math.exp(-DISCRIMINATION * (theta - b)))
}

export function estimate(responses: Response[]): { theta: number; se: number } {
  const post = GRID.map((t) => Math.exp(-0.5 * ((t - PRIOR_MEAN) / PRIOR_SD) ** 2))
  for (const r of responses) {
    for (let i = 0; i < GRID.length; i++) {
      const p = pCorrect(GRID[i] as number, r.b, r.guess)
      post[i] = (post[i] as number) * (r.correct ? p : 1 - p)
    }
  }
  const z = post.reduce((a, b) => a + b, 0) || 1
  let mean = 0
  for (let i = 0; i < GRID.length; i++) mean += (GRID[i] as number) * (post[i] as number) / z
  let v = 0
  for (let i = 0; i < GRID.length; i++) v += ((GRID[i] as number) - mean) ** 2 * (post[i] as number) / z
  return { theta: mean, se: Math.sqrt(v) }
}

export function thetaToLevel(theta: number): Cefr {
  const i = Math.max(1, Math.min(6, Math.round(theta))) - 1
  return CEFR_LEVELS[i] as Cefr
}

/** Choose next item index: difficulty closest to θ, random tie-break among the 3 closest. */
export function nextItemIndex<T extends { b: number }>(items: T[], used: Set<number>, theta: number, rng = Math.random): number | null {
  const ranked = items
    .map((it, i) => ({ i, d: Math.abs(it.b - theta) + rng() * 0.01 }))
    .filter((x) => !used.has(x.i))
    .sort((a, b) => a.d - b.d)
  if (!ranked.length) return null
  const top = ranked.slice(0, Math.min(2, ranked.length))
  return (top[Math.floor(rng() * top.length)] as { i: number }).i
}

export const ITEMS_PER_SKILL: Record<Skill, number> = { vocabulary: 6, grammar: 6, reading: 4, listening: 4 }

export interface SkillSummary { skill: Skill; level: Cefr; theta: number }

export function overallLevel(skills: SkillSummary[]): Cefr {
  if (!skills.length) return 'A1'
  // Weighted: vocabulary and grammar slightly heavier (more items, more reliable)
  const w: Record<Skill, number> = { vocabulary: 1.2, grammar: 1.2, reading: 1, listening: 1 }
  let s = 0
  let ws = 0
  for (const k of skills) { s += k.theta * w[k.skill]; ws += w[k.skill] }
  return thetaToLevel(s / ws)
}

export function strengthsAndWeaknesses(skills: SkillSummary[]): { strengths: Skill[]; weaknesses: Skill[] } {
  if (!skills.length) return { strengths: [], weaknesses: [] }
  const mean = skills.reduce((a, s) => a + s.theta, 0) / skills.length
  const sorted = skills.slice().sort((a, b) => b.theta - a.theta)
  const strengths = sorted.filter((s) => s.theta >= mean + 0.35).map((s) => s.skill)
  const weaknesses = sorted.filter((s) => s.theta <= mean - 0.35).map((s) => s.skill).reverse()
  if (!weaknesses.length) {
    const lowest = sorted[sorted.length - 1]
    if (lowest && sorted.length > 1 && (sorted[0] as SkillSummary).theta - lowest.theta > 0.2) weaknesses.push(lowest.skill)
  }
  return { strengths, weaknesses }
}

/** Product rule for offering extra evidence, never an automatic level promotion. */
export function needsFollowUp(responses: Response[]) {
  if (responses.length < 4 || responses.filter(r => r.correct).length < 0.8 * responses.length) return false
  const { theta, se } = estimate(responses)
  return theta >= 3.5 && se >= 0.5
}

/** Descriptive band of one posterior SD either side, not a calibrated CEFR interval. */
export function placementBand(theta: number, se: number) {
  const low = thetaToLevel(theta - se)
  const high = thetaToLevel(theta + se)
  return low === high ? low : low + '–' + high
}
