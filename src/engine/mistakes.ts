import type { Attempt } from '../db/types'

/**
 * Mistake Lab analysis.
 *  - Grammar topics with repeated errors (≥2 errors, accuracy < 75%, recency-weighted)
 *  - Words you keep missing
 *  - Confusion pairs: you chose X when the answer was Y, more than once
 */

export interface TopicWeakness { topic: string; errors: number; attempts: number; accuracy: number; score: number }
export interface WordWeakness { wordId: string; errors: number; attempts: number }
export interface Confusion { expected: string; chosen: string; count: number }

const HALF_LIFE_DAYS = 21

function weight(at: number, now: number) {
  return Math.pow(0.5, (now - at) / (HALF_LIFE_DAYS * 86_400_000))
}

/** Errors, answers and both again with recency weights, valid at the time `now` they were counted for. */
export type TopicTally = Record<string, { e: number; n: number; we: number; wn: number }>

/** `earlier` holds answers counted before; every weight halves at the same pace, so they only need rescaling. */
export function tallyTopics(attempts: Attempt[], now: number, earlier: { tally: TopicTally; at: number } = { tally: {}, at: now }): TopicTally {
  const scale = weight(earlier.at, now)
  const out: TopicTally = Object.fromEntries(Object.entries(earlier.tally).map(([topic, x]) =>
    [topic, { e: x.e, n: x.n, we: x.we * scale, wn: x.wn * scale }]))
  for (const a of attempts) {
    if (!a.topic) continue
    const x = out[a.topic] ??= { e: 0, n: 0, we: 0, wn: 0 }
    const w = weight(a.at, now)
    x.n++; x.wn += w
    if (!a.correct) { x.e++; x.we += w }
  }
  return out
}

export function topicWeaknesses(attempts: Attempt[], now = Date.now(), earlier?: { tally: TopicTally; at: number }): TopicWeakness[] {
  return Object.entries(tallyTopics(attempts, now, earlier))
    .map(([topic, x]) => ({ topic, errors: x.e, attempts: x.n, accuracy: x.n ? (x.n - x.e) / x.n : 1, score: x.we / Math.max(1, x.wn) * Math.log2(1 + x.we) }))
    .filter((t) => t.errors >= 2 && t.accuracy < 0.75)
    .sort((a, b) => b.score - a.score)
}

export function tallyWords(attempts: Attempt[], earlier: WordWeakness[] = []): WordWeakness[] {
  const m = new Map(earlier.map(x => [x.wordId, { ...x }]))
  for (const a of attempts) {
    if (!a.wordId) continue
    const x = m.get(a.wordId) ?? { wordId: a.wordId, errors: 0, attempts: 0 }
    x.attempts++
    if (!a.correct) x.errors++
    m.set(a.wordId, x)
  }
  return [...m.values()]
}

export function wordWeaknesses(attempts: Attempt[], earlier?: WordWeakness[]): WordWeakness[] {
  return tallyWords(attempts, earlier).filter((x) => x.errors > 0).sort((a, b) => b.errors - a.errors || a.attempts - b.attempts)
}

export function confusions(attempts: Attempt[]): Confusion[] {
  const m = new Map<string, Confusion>()
  for (const a of attempts) {
    if (a.correct || !a.chosen || !a.expected) continue
    const key = `${a.expected}→${a.chosen}`
    const x = m.get(key) ?? { expected: a.expected, chosen: a.chosen, count: 0 }
    x.count++
    m.set(key, x)
  }
  return [...m.values()].filter((c) => c.count >= 2).sort((a, b) => b.count - a.count)
}
