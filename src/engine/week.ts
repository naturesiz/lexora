import type { WeekSet, Word } from '../content/schema'
import type { WeekProgress, WordState } from '../db/types'
import { clozeContext, firstAvailable, meaningChoice, readingQuestion, recallTyped, storyCloze, type GenContext, type Lang } from './questions/generate'
import type { Question } from './questions/types'
import { storyMarks, type Mark } from './storyRecall'
import { stripBraces } from './text'

/**
 * Seven-day sets: the same three words on seven study days, then the next three.
 * Each day starts with writing the words from memory, before the text of the day can show them.
 * A missed day moves the rest of the set back. It never skips a day or adds up.
 */
export const WEEK_DAYS = 7
export const WEEK_WORDS = 3

export const weekGroup = (ids: string[]) => ids.join('+')
export const weekIds = (group: string) => group.split('+')

export interface WeekStatus {
  group: string
  ids: string[]
  /** Finished days, 0 to 7. */
  done: number
  /** The day of today has been finished. */
  today: boolean
  finished: boolean
}

/** Every started set, unfinished first. A paused word can lag behind, so the furthest word gives the day. */
export function weekSets(states: WordState[], today: string): WeekStatus[] {
  const groups = new Map<string, WeekProgress[]>()
  for (const { week } of states) if (week) groups.set(week.group, [...groups.get(week.group) ?? [], week])
  return [...groups].map(([group, rows]) => {
    const done = Math.max(...rows.map(r => r.days.length))
    return { group, ids: weekIds(group), done, finished: done >= WEEK_DAYS, today: rows.some(r => (r.days.at(-1)?.day ?? '') >= today) }
  }).sort((a, b) => Number(a.finished) - Number(b.finished))
}

export const activeWeek = (states: WordState[], today: string) => weekSets(states, today).find(w => !w.finished)

/** The word stays in the session until it is written without a hint. */
export function weekAfter(w: WeekProgress, recalled: boolean, today: string): WeekProgress {
  if (w.wrote === today) return w
  return recalled ? { ...w, wrote: today } : { ...w, missed: today }
}

export function finishDay(w: WeekProgress, today: string): WeekProgress {
  if (w.wrote !== today || w.days.length >= WEEK_DAYS || (w.days.at(-1)?.day ?? '') >= today) return w
  return { ...w, days: [...w.days, { day: today, first: w.missed !== today }] }
}

/** First answers on later days. The first day follows the teaching card and proves nothing. */
export function weekResult(states: WordState[], group: string) {
  const later = states.flatMap(s => s.week?.group === group ? s.week.days.slice(1) : [])
  return { total: later.length, recalled: later.filter(d => d.first).length }
}

/* ------------------------------------------------------------------ steps of a day */

export type WeekStepKind = 'meet' | 'choose' | 'write' | 'read' | 'practise'
export interface WeekStep { kind: WeekStepKind; wordId?: string; attempt?: number }

/** `written` are the words already written today, for example before the app was closed. */
export function weekSteps(day: number, ids: string[], hasText: boolean, written: ReadonlySet<string> = new Set()): WeekStep[] {
  const open = ids.filter(id => !written.has(id))
  const each = (kind: WeekStepKind, list = ids) => list.map(wordId => ({ kind, wordId }))
  const read: WeekStep[] = hasText ? [{ kind: 'read' }] : []
  if (day === 0) return [...each('meet', open), ...each('choose', open), ...read, ...each('write', open)]
  return [...each('write', open), ...read, ...(day < WEEK_DAYS - 1 ? each('practise') : [])]
}

/** Repeats a missed step later in its own part of the session, never after the text that shows the answer. */
export function repeatStep(queue: WeekStep[], step: WeekStep): WeekStep[] {
  const end = queue.findIndex(s => s.kind !== step.kind)
  const at = Math.min(2, end < 0 ? queue.length : end)
  return [...queue.slice(0, at), { ...step, attempt: (step.attempt ?? 0) + 1 }, ...queue.slice(at)]
}

/* ------------------------------------------------------------------ texts */

/** "manage" → "managed", "postpone" → "postponing". */
const isFormOf = (form: string, word: string) => form.toLowerCase().startsWith(word.toLowerCase().replace(/e$/, ''))

/** The words of a text in reading order. */
export function dayWords(set: WeekSet, day: number, byId: ReadonlyMap<string, Word>): string[] {
  const forms = [...(set.days[day]?.text ?? '').matchAll(/\{([^}]+)\}/g)].map(m => m[1] ?? '')
  return forms.flatMap(f => set.words.find(id => isFormOf(f, byId.get(id)?.word ?? id)) ?? [])
}

export function dayMarks(set: WeekSet, day: number, byId: ReadonlyMap<string, Word>): Mark[] {
  const text = set.days[day]?.text
  return text ? storyMarks({ paragraphs: [text], words: dayWords(set, day, byId) }) : []
}

export function dayQuestion(set: WeekSet, day: number, lang: Lang): Question | null {
  const d = set.days[day]
  const q = d && readingQuestion({ id: `${set.id}-${day + 1}`, level: set.level, title: set.title, text: stripBraces(d.text), questions: [d.question] }, 0, lang)
  return q ? { ...q, context: undefined, contextTitle: undefined } : null
}

/* ------------------------------------------------------------------ questions */

/** One more exercise after the text. It changes every day. */
const PRACTISE: string[][] = [
  [],
  ['cloze', 'reverse-choice'],
  ['listening-sentence', 'listening-word'],
  ['ordering', 'reverse-choice'],
  ['synonym', 'antonym', 'word-formation', 'reverse-choice'],
  ['comprehension', 'true-false'],
]

/** Days one to four ask for the word itself, days five and six for its form in the last text, day seven in an unseen one. */
export function weekQuestion(
  w: Word, day: number, kind: WeekStepKind, ctx: GenContext, set: WeekSet | undefined, byId: ReadonlyMap<string, Word>,
): Question {
  if (kind === 'choose') return meaningChoice(w, ctx)
  const example = w.examples.length ? day % w.examples.length : 0
  if (kind === 'practise') return firstAvailable(w, PRACTISE[day] ?? [], { ...ctx, example })
  if (day < 4) return recallTyped(w, ctx)
  const mark = set && dayMarks(set, day === WEEK_DAYS - 1 ? day : day - 1, byId).find(m => m.wordId === w.id)
  return (mark ? storyCloze(w, mark.sentence, ctx) : clozeContext(w, { ...ctx, example })) ?? recallTyped(w, ctx)
}
