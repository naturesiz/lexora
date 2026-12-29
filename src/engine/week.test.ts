import { describe, expect, it } from 'vitest'
import { content } from '../content/study'
import { newWordState } from '../db/defaults'
import type { WeekProgress, WordState } from '../db/types'
import { canRelearn } from './relearnWords'
import { TRIAL_ORDER } from './teachingTrial'
import { activeWeek, dayQuestion, finishDay, repeatStep, WEEK_DAYS, weekAfter, weekGroup, weekQuestion, weekResult, weekSets, weekSteps } from './week'
import { openSets, wordsForWeek } from './weekWords'

const set = content.weeks.find(s => s.level === 'B1')!
const group = weekGroup(set.words)
const state = (wordId: string, week?: WeekProgress): WordState => ({ ...newWordState('p', wordId), week })
const byId = (rows: WordState[]) => new Map(rows.map(s => [s.wordId, s]))
const days = (n: number) => Array.from({ length: n }, (_, i) => ({ day: `2026-12-0${i + 1}`, first: i !== 1 }))

describe('days', () => {
  it('counts a day once, only after writing, and a missed day skips nothing', () => {
    let w: WeekProgress = { group, days: [] }
    expect(finishDay(w, '2026-12-30')).toEqual(w)
    w = weekAfter(weekAfter(w, false, '2026-12-30'), true, '2026-12-30')
    w = finishDay(finishDay(w, '2026-12-30'), '2026-12-30')
    expect(w.days).toEqual([{ day: '2026-12-30', first: false }])
    expect(activeWeek([state('manage', w)], '2026-12-30')).toMatchObject({ done: 1, today: true })
    expect(activeWeek([state('manage', w)], '2027-01-04')).toMatchObject({ done: 1, today: false })
    w = finishDay(weekAfter(w, true, '2027-01-04'), '2027-01-04')
    expect(w.days[1]).toEqual({ day: '2027-01-04', first: true })
    // A later exercise cannot turn a written word into a missed one.
    expect(weekAfter(w, false, '2027-01-04')).toEqual(w)
  })

  it('ends after seven days and leaves the first one out of the result', () => {
    const rows = set.words.map(id => state(id, { group, days: days(WEEK_DAYS) }))
    expect(activeWeek(rows, '2026-12-08')).toBeUndefined()
    expect(weekSets(rows, '2026-12-08')).toMatchObject([{ group, finished: true, done: 7 }])
    expect(weekResult(rows, group)).toEqual({ total: 18, recalled: 15 })
    expect(finishDay({ group, days: days(7), wrote: '2026-12-08' }, '2026-12-08').days).toHaveLength(7)
  })
})

describe('steps', () => {
  it('asks from memory before the text of the day, except on the first day', () => {
    const kinds = (day: number) => weekSteps(day, set.words, true).map(s => s.kind)
    expect(kinds(0)).toEqual([...Array(3).fill('meet'), ...Array(3).fill('choose'), 'read', ...Array(3).fill('write')])
    for (let d = 1; d < 6; d++) expect(kinds(d)).toEqual([...Array(3).fill('write'), 'read', ...Array(3).fill('practise')])
    expect(kinds(6)).toEqual([...Array(3).fill('write'), 'read'])
    expect(weekSteps(2, ['a', 'b'], false, new Set(['a'])).map(s => s.kind + s.wordId)).toEqual(['writeb', 'practisea', 'practiseb'])
  })

  it('repeats a missed word before the text that shows it', () => {
    const [first, ...rest] = weekSteps(6, set.words, true)
    expect(repeatStep(rest, first!).map(s => s.kind)).toEqual(['write', 'write', 'write', 'read'])
    const last = repeatStep(rest.slice(2), first!)
    expect(last[0]).toMatchObject({ kind: 'write', attempt: 1 })
    expect(last[0]).not.toBe(first)
  })
})

describe('questions', () => {
  it('has a question for every word of every set on all seven days', () => {
    for (const s of content.weeks) for (let day = 0; day < WEEK_DAYS; day++) {
      expect(dayQuestion(s, day, 'tr')).toMatchObject({ answer: s.days[day]!.question.options[0], context: undefined })
      for (const id of s.words) {
        const q = weekQuestion(content.wordById.get(id)!, day, 'write', { pool: content.words, lang: 'tr' }, s, content.wordById)
        expect(q.format, `${id} ${day}`).toBe('typed')
        expect(q.kind, `${id} ${day}`).toBe(day < 4 ? 'recall-typed' : 'cloze-context')
        if (day === 6) expect(s.days[6]!.text.replace(/[{}]/g, '')).toContain(q.prompt.replace('_____', q.answer))
        if (day > 0 && day < 6) expect(weekQuestion(content.wordById.get(id)!, day, 'practise', { pool: content.words, lang: 'tr' }, s, content.wordById).wordId).toBe(id)
      }
    }
  })

  it('falls back to dictionary sentences, or the word itself, without a story', () => {
    const w = content.wordById.get('kitchen')!
    const ctx = { pool: content.words, lang: 'tr' as const }
    expect(weekQuestion(w, 6, 'write', ctx, undefined, content.wordById).kind).toBe('cloze-context')
    expect(weekQuestion({ ...w, examples: [] }, 6, 'write', ctx, undefined, content.wordById).kind).toBe('recall-typed')
  })
})

describe('choice of words', () => {
  it('offers the nearest unstarted set first and keeps its words out of other lessons', () => {
    expect(openSets(content.weeks, new Map(), 'B1')[0]!.id).toBe(set.id)
    const started = byId([state('manage', { group, days: [] })])
    expect(openSets(content.weeks, started, 'B1').map(s => s.id)).not.toContain(set.id)
    expect(canRelearn(content.wordById.get('manage')!, started.get('manage'))).toBe(false)
    const free = wordsForWeek(content.words, content.weeks, started, 'B1', [])
    expect(free).toHaveLength(3)
    for (const w of free) expect([...TRIAL_ORDER, ...content.weeks.flatMap(s => s.words)]).not.toContain(w.id)
    expect(wordsForWeek(content.words.slice(0, 2), [], new Map(), 'B1', [])).toEqual([])
  })
})
