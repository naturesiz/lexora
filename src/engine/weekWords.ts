import type { Category, Cefr, WeekSet, Word } from '../content/schema'
import { CEFR_LEVELS } from '../content/constants'
import type { WordState } from '../db/types'
import { canRelearn } from './relearnWords'
import { WEEK_WORDS } from './week'
import { freshWords, rankFresh } from './wordSelection'

/** Sets with a story that were not started yet, nearest to the learner's level first. */
export function openSets(sets: WeekSet[], states: Map<string, WordState>, level: Cefr | null): WeekSet[] {
  const target = CEFR_LEVELS.indexOf(level ?? 'A1')
  const distance = (s: WeekSet) => Math.abs(CEFR_LEVELS.indexOf(s.level) - target)
  return sets.filter(s => s.words.every(id => !states.get(id)?.week && states.get(id)?.status !== 'suspended'))
    .sort((a, b) => distance(a) - distance(b))
}

/** Three new words from the dictionary, so the sets never run out. Words that belong to a story wait for it. */
export function wordsForWeek(
  words: Word[], sets: WeekSet[], states: Map<string, WordState>, level: Cefr | null, focus: Category[],
): Word[] {
  const reserved = new Set(sets.flatMap(s => s.words))
  const open = words.filter(w => !reserved.has(w.id) && canRelearn(w, states.get(w.id)))
  const picked = rankFresh(freshWords(open, states), states, level, focus, WEEK_WORDS)
  return picked.length === WEEK_WORDS ? picked : []
}
