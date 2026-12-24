import { describe, expect, it } from 'vitest'
import { content } from '../content/study'
import { newWordState } from '../db/defaults'
import type { Relearn, WordState } from '../db/types'
import { newCard } from './fsrs'
import { delayedRecall, isFinished, isRelearnDue, nextDay, relearnAfter } from './relearn'
import { canRelearn, relearnCandidates, relearnQuestion } from './relearnWords'
import { TRIAL_ORDER } from './teachingTrial'

const state = (wordId: string, relearn?: Relearn, extra: Partial<WordState> = {}): WordState =>
  ({ ...newWordState('p', wordId), relearn, ...extra })

describe('schedule', () => {
  it('waits 1, 3 and 7 days across a month end and finishes after four days', () => {
    let r: Relearn = { sessions: [] }
    expect(isRelearnDue(state('a', r), '2026-12-30')).toBe(true)
    for (const [day, next] of [['2026-12-30', '2026-12-31'], ['2026-12-31', '2027-01-03'], ['2027-01-03', '2027-01-10'], ['2027-01-10', undefined]] as const) {
      expect(isRelearnDue(state('a', r), day)).toBe(true)
      r = relearnAfter(r, true, day)
      expect(nextDay(r)).toBe(next)
      expect(isRelearnDue(state('a', r), day)).toBe(false)
    }
    expect(isFinished(r)).toBe(true)
    expect(isRelearnDue(state('a', r), '2028-01-01')).toBe(false)
  })

  it('keeps a missed word due the same day and does not call its success a first try', () => {
    const missed = relearnAfter({ sessions: [{ day: '2026-12-01', first: true }], cue: 'x' }, false, '2026-12-05')
    expect(isRelearnDue(state('a', missed), '2026-12-05')).toBe(true)
    const done = relearnAfter(missed, true, '2026-12-05')
    expect(done.sessions[1]).toEqual({ day: '2026-12-05', first: false })
    expect(done.cue).toBe('x')
    expect(relearnAfter(done, true, '2026-12-05')).toEqual(done)
    expect(isRelearnDue(state('a', missed, { status: 'suspended' }), '2026-12-05')).toBe(false)
  })

  it('leaves the first day out of the delayed result', () => {
    const r = { sessions: [{ day: '2026-12-01', first: true }, { day: '2026-12-02', first: false }, { day: '2026-12-05', first: true }] }
    expect(delayedRecall([state('a', r), state('b')])).toEqual({ total: 2, recalled: 1 })
  })
})

describe('words', () => {
  it('never offers trial, started or suspended words and puts missed words first', () => {
    const card = { ...newCard(), lapses: 2 }
    const states = new Map([
      state('family', { sessions: [] }), state('kitchen', undefined, { status: 'review', card, due: card.due }),
      state('ticket', undefined, { status: 'suspended' }),
    ].map(s => [s.wordId, s]))
    const ids = relearnCandidates(content.words, states, 'B2', [], content.words.length).map(w => w.id)
    expect(ids[0]).toBe('kitchen')
    for (const id of [...TRIAL_ORDER, 'family', 'ticket']) expect(ids).not.toContain(id)
    for (const id of TRIAL_ORDER) expect(canRelearn(content.words.find(w => w.id === id)!, undefined)).toBe(false)
  })

  it('asks the word twice, then two different sentences', () => {
    const w = content.words.find(x => x.id === 'kitchen')!
    const q = [0, 1, 2, 3].map(n => relearnQuestion(w, n, { pool: content.words, lang: 'tr' }))
    expect(q.map(x => x.kind)).toEqual(['recall-typed', 'recall-typed', 'cloze-context', 'cloze-context'])
    expect(q[2]!.prompt).not.toBe(q[3]!.prompt)
    expect(relearnQuestion({ ...w, examples: [] }, 3, { pool: content.words, lang: 'tr' }).kind).toBe('recall-typed')
  })
})
