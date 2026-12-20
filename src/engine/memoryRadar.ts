import type { WordState } from '../db/types'
import { retrievability } from './fsrs'

/**
 * Memory Radar: words whose recall probability is sliding toward forgetting.
 * Zones by current recall probability R:
 *   safe      R ≥ 0.90
 *   fading    0.75 ≤ R < 0.90   ← best moment to review (desirable difficulty)
 *   critical  R < 0.75          ← overdue / likely forgotten
 * Priority favours words that are fading AND have low stability (fragile memories)
 * and words with past lapses.
 */
export type RadarZone = 'safe' | 'fading' | 'critical'

export interface RadarPoint {
  wordId: string
  r: number
  zone: RadarZone
  priority: number
  stability: number
}

export function radarZone(r: number): RadarZone {
  if (r >= 0.9) return 'safe'
  if (r >= 0.75) return 'fading'
  return 'critical'
}

export function memoryRadar(states: WordState[], now = Date.now()): RadarPoint[] {
  const pts: RadarPoint[] = []
  for (const s of states) {
    if (!s.card || s.status === 'suspended') continue
    const r = retrievability(s.card, now)
    if (r == null) continue
    const zone = radarZone(r)
    const fragility = 1 / (1 + s.card.stability / 7)
    const priority = (1 - r) * 0.6 + fragility * 0.25 + Math.min(s.card.lapses, 4) * 0.04
    pts.push({ wordId: s.wordId, r, zone, priority, stability: s.card.stability })
  }
  return pts.sort((a, b) => b.priority - a.priority)
}

export function radarSummary(points: RadarPoint[]) {
  return {
    safe: points.filter((p) => p.zone === 'safe').length,
    fading: points.filter((p) => p.zone === 'fading').length,
    critical: points.filter((p) => p.zone === 'critical').length,
  }
}

/** Cards already due belong to the due queue, not the daily early-review task. */
export function plannedRadar(points: RadarPoint[], states: ReadonlyMap<string, WordState>, now: number) {
  return points.filter(p => p.zone !== 'safe' && (states.get(p.wordId)?.due ?? 0) > now)
}
