import type { Scenario, Story, Word } from '../content/schema'
import type { Attempt, WordState } from '../db/types'
import { DAY_MS, startOfDay } from '../lib/date'
import type { Question } from './questions/types'
import { storyCloze, type GenContext } from './questions/generate'
import { splitCloze, stripBraces } from './text'

/** One word at the place where a story or dialogue uses it. The sentence keeps the braces of this word only. */
export interface Mark { wordId: string; sentence: string }
export interface Token { text: string; wordId?: string }

/** Days to wait before writing the words of a text again: after reading it, then after each recall. */
const WAIT_DAYS = [1, 7, 21]

const sentences = (text: string) => text.split(/(?<=[.!?]["”]?)\s+/)

function marksIn(texts: string[], words: string[]): Mark[] {
  let next = 0
  return texts.flatMap(sentences).flatMap(sentence =>
    [...sentence.matchAll(/\{[^}]+\}/g)].flatMap(m => {
      const wordId = words[next++]
      if (!wordId) return []
      const rest = (part: string) => stripBraces(part)
      return [{ wordId, sentence: rest(sentence.slice(0, m.index)) + m[0] + rest(sentence.slice(m.index + m[0].length)) }]
    }))
}

export const storyMarks = (story: Pick<Story, 'paragraphs' | 'words'>) => marksIn(story.paragraphs, story.words)

export const scenarioTexts = (s: Pick<Scenario, 'nodes'>) =>
  Object.values(s.nodes).flatMap(n => [n.line, ...n.choices.map(c => c.text)])

export const scenarioMarks = (s: Pick<Scenario, 'nodes' | 'words'>) => marksIn(scenarioTexts(s), s.words ?? [])

/** Splits every paragraph into plain text and the words a learner can tap. */
export function storyTokens(story: Pick<Story, 'paragraphs' | 'words'>, wordById: ReadonlyMap<string, Word>): Token[][] {
  if (storyMarks(story).length) {
    let next = 0
    return story.paragraphs.map(p => p.split(/(\{[^}]+\})/).filter(Boolean).map(part =>
      part.startsWith('{') ? { text: stripBraces(part), wordId: story.words[next++] } : { text: part }))
  }
  // Older stories have no marks. An inflected form adds up to three letters to the word.
  const list = story.words.map(id => [wordById.get(id)?.word.toLowerCase() ?? id, id] as const)
  return story.paragraphs.map(p => p.split(/(\b[\w']+\b)/).filter(Boolean).map(text => {
    const wordId = list.find(([w]) => text.toLowerCase().startsWith(w) && text.length - w.length <= 3)?.[1]
    return wordId ? { text, wordId } : { text }
  }))
}

/** Only words from the learner's own lessons are asked. The others are there to be met. */
export const knownMarks = (marks: Mark[], states: ReadonlyMap<string, Pick<WordState, 'introducedAt'>>) =>
  marks.filter(m => states.get(m.wordId)?.introducedAt != null)

/** The item id ties the answer to the text, so the next recall can be planned. */
export function markQuestion(textId: string, mark: Mark, word: Word, ctx: GenContext): Question | null {
  const q = splitCloze(mark.sentence) && storyCloze(word, mark.sentence, ctx)
  return q ? { ...q, itemId: `${textId}@${word.id}` } : null
}

export interface TextHistory { last: number; recalls: number }

/** When each story and dialogue was last used, and on how many days its words were written. */
export function textHistory(attempts: Pick<Attempt, 'itemId' | 'at'>[]): Map<string, TextHistory> {
  const days = new Map<string, Set<number>>()
  const out = new Map<string, TextHistory>()
  for (const { itemId, at } of attempts) {
    const [, id = '', sep] = /^([^#:@]+)([#:@])/.exec(itemId) ?? []
    if (!sep) continue
    const recalls = days.get(id) ?? new Set<number>()
    days.set(id, recalls)
    if (sep === '@') recalls.add(startOfDay(at))
    out.set(id, { last: Math.max(at, out.get(id)?.last ?? 0), recalls: recalls.size })
  }
  return out
}

/** Reading a text and writing its words a few minutes later proves little. Ask again after a day, a week, three weeks. */
export function recallDue(history: TextHistory | undefined, now: number): boolean {
  const wait = history && WAIT_DAYS[history.recalls]
  // Half a day of slack keeps a clock change from moving the day.
  return !!wait && startOfDay(now) - startOfDay(history.last) >= (wait - 0.5) * DAY_MS
}

export interface TextGroups<T> { due: T[]; forYou: T[]; rest: T[] }

/** Texts to recall first, then the unread ones with the most words from the learner's lessons, then all others. */
export function groupTexts<T extends { id: string; words?: string[] }>(
  texts: T[], marksOf: (text: T) => Mark[], states: ReadonlyMap<string, Pick<WordState, 'introducedAt'>>,
  history: ReadonlyMap<string, TextHistory>, now: number,
): TextGroups<T> {
  const known = new Map(texts.map(x => [x.id, knownMarks(marksOf(x), states).length]))
  const n = (x: T) => known.get(x.id) ?? 0
  const due = texts.filter(x => n(x) > 0 && recallDue(history.get(x.id), now))
    .sort((a, b) => history.get(a.id)!.last - history.get(b.id)!.last)
  const forYou = texts.filter(x => n(x) > 1 && !history.has(x.id)).sort((a, b) => n(b) - n(a)).slice(0, 4)
  const shown = new Set([...due, ...forYou])
  return { due, forYou, rest: texts.filter(x => !shown.has(x)) }
}
