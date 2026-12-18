import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs'
import type { StoredCard } from '../db/types'

/**
 * FSRS (Free Spaced Repetition Scheduler) wrapper.
 * FSRS answers ONE question: "when should this word be reviewed so recall probability stays ≈ 90%?"
 * It is intentionally separate from the Learning Score (engine/learningScore.ts).
 */

export const REQUEST_RETENTION = 0.9

const scheduler = fsrs(generatorParameters({ request_retention: REQUEST_RETENTION, enable_fuzz: true, enable_short_term: true, maximum_interval: 3650 }))

export type ReviewRating = 1 | 2 | 3 | 4
export const RATING = { again: 1, hard: 2, good: 3, easy: 4 } as const

export function toCard(s: StoredCard): Card {
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    elapsed_days: s.elapsed_days,
    scheduled_days: s.scheduled_days,
    learning_steps: s.learning_steps,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state as State,
    last_review: s.last_review == null ? undefined : new Date(s.last_review),
  }
}

export function fromCard(c: Card): StoredCard {
  return {
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.getTime() : null,
  }
}

export function newCard(now = Date.now()): StoredCard {
  return fromCard(createEmptyCard(new Date(now)))
}

export function review(card: StoredCard, rating: ReviewRating, now = Date.now()): StoredCard {
  const result = scheduler.next(toCard(card), new Date(now), rating as Grade)
  return fromCard(result.card)
}

/** Interval preview for the four buttons (ms until due). */
export function previewIntervals(card: StoredCard, now = Date.now()): Record<ReviewRating, number> {
  const p = scheduler.repeat(toCard(card), new Date(now))
  return {
    1: p[Rating.Again].card.due.getTime() - now,
    2: p[Rating.Hard].card.due.getTime() - now,
    3: p[Rating.Good].card.due.getTime() - now,
    4: p[Rating.Easy].card.due.getTime() - now,
  }
}

/** Current probability of recall (0–1). Null for cards never reviewed. */
export function retrievability(card: StoredCard | null, now = Date.now()): number | null {
  if (!card || card.state === State.New || card.last_review == null) return null
  const r = scheduler.get_retrievability(toCard(card), new Date(now), false)
  return Number.isFinite(r) ? Math.max(0, Math.min(1, r)) : null
}

export function formatInterval(ms: number, lang: 'tr' | 'en' = 'en'): string {
  const min = Math.round(ms / 60000)
  const u = lang === 'tr' ? { m: 'dk', h: 'sa', d: 'g', mo: 'ay', y: 'y' } : { m: 'm', h: 'h', d: 'd', mo: 'mo', y: 'y' }
  if (min < 60) return `${Math.max(1, min)}${u.m}`
  const h = Math.round(min / 60)
  if (h < 24) return `${h}${u.h}`
  const d = Math.round(h / 24)
  if (d < 31) return `${d}${u.d}`
  const mo = Math.round(d / 30)
  if (mo < 12) return `${mo}${u.mo}`
  return `${(d / 365).toFixed(1)}${u.y}`
}

export { State as CardState }
