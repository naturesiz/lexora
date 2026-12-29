import type { Category, Cefr, Word } from '../content/schema'
import { CEFR_LEVELS } from '../content/constants'
import type { WordState } from '../db/types'

// Older restores can have a started word labelled 'new'. Resume without rewriting stored data.
export function isUnfinished(s: WordState) {
  return !s.card && (s.status === 'learning' || (s.status === 'new' && s.introducedAt != null))
}

/** Unfinished words for this session. The word the learner opened comes first, so its saved stage is kept. */
export function resumeWords(states: WordState[], known: { has(id: string): boolean }, n: number, focusId?: string | null) {
  return states.filter(s => isUnfinished(s) && known.has(s.wordId))
    .sort((a, b) => Number(b.wordId === focusId) - Number(a.wordId === focusId)).slice(0, n)
}

/**
 * Choose which new words to introduce next.
 * Prefers the learner's vocabulary level, then one level above (i+1), then below;
 * prefers focus categories; skips words already introduced.
 */
export function selectNewWords(
  words: Word[], states: Map<string, WordState>, level: Cefr | null, focus: Category[], n: number,
): Word[] {
  return rankFresh(freshWords(words, states), states, level, focus, n)
}

export function freshWords(words: Word[], states: Map<string, WordState>) {
  return words.filter((w) => {
    const s = states.get(w.id)
    // A word of the Lasting tab or of a seven-day set is taught there.
    return !s || (!s.relearn && !s.week && s.status === 'new' && s.introducedAt == null)
  })
}

export function rankFresh(
  fresh: Word[], states: Map<string, WordState>, level: Cefr | null, focus: Category[], n: number,
): Word[] {
  if (n <= 0) return []
  const target = CEFR_LEVELS.indexOf(level ?? 'A1')
  const levelCost = (w: Word) => {
    const d = CEFR_LEVELS.indexOf(w.level) - target
    if (d === 0) return 0
    if (d === 1) return 1
    if (d === -1) return 1.5
    return Math.abs(d) * 2 + (d > 0 ? 0.5 : 0)
  }
  const catBonus = (w: Word) => (focus.length && w.categories.some((c) => focus.includes(c)) ? -0.6 : 0)
  const favBonus = (w: Word) => (states.get(w.id)?.favorite ? -1 : 0)
  return fresh
    .map((w, i) => ({ w, cost: levelCost(w) + catBonus(w) + favBonus(w) + i * 0.0001 }))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, n)
    .map((x) => x.w)
}
