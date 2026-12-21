import { expect, it } from 'vitest'
import { content } from '../content'
import { newWordState } from '../db/defaults'
import type { Attempt } from '../db/types'
import { plansEn } from '../i18n/teaching/plans.en'
import { plansTr } from '../i18n/teaching/plans.tr'
import { DAY_MS } from '../lib/date'
import { newCard } from './fsrs'
import { PAIRS, PLAN, planFor, planQuestion, PLAN_STAGES, skeleton, techniqueFor, TRIAL_ORDER, trialResults } from './teachingTrial'
import { stripBraces } from './text'

const word = (id: string) => content.wordById.get(id)!
const ctx = { pool: content.words, lang: 'tr' as const }
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

it('pairs twenty distinct words by part of speech and similar level', () => {
  expect(new Set(TRIAL_ORDER).size).toBe(20)
  for (const [a, b] of PAIRS) {
    expect(word(a).pos, a).toBe(word(b).pos)
    expect(Math.abs(levels.indexOf(word(a).level) - levels.indexOf(word(b).level)), a).toBeLessThanOrEqual(2)
  }
})

it.each([['tr', plansTr], ['en', plansEn]] as const)('has a complete %s plan that never prints the answer in the final question', (_, plans) => {
  for (const [id] of PAIRS) {
    const p = plans[id]
    for (const text of [p.look, p.core, p.pattern, p.right, p.miss, p.later]) expect(text.length, id).toBeGreaterThan(10)
    expect(p.later.toLowerCase(), id).not.toContain(id)
    if (id !== 'reluctant') expect(new Set([...p.fits, ...p.not]).size, id).toBe(4)
    expect(p.fits, id).toHaveLength(p.not.length)
  }
})

it('moves from assisted writing to unaided writing, an unseen sentence and a situation', () => {
  for (const [id] of PAIRS) {
    const w = word(id)
    const q = (stage: number) => planQuestion(w, stage, ctx, plansTr[id].later)!
    expect(q(1)).toMatchObject({ format: 'typed', support: skeleton(w.word), answer: w.word })
    expect(q(1).support, id).not.toBe(Array.from(w.word).join(' '))
    expect(q(2).kind).toBe('comprehension')
    expect(q(3).audioOnly).toBe(true)
    for (const stage of [4, 6]) {
      const { support, hint, context } = q(stage)
      expect([support, hint, context], id).toEqual([undefined, undefined, undefined])
    }
    expect(q(5).answer.toLowerCase(), id).toContain(id)
    expect(w.examples.map(stripBraces), id).not.toContain(stripBraces(w.transfer!.text))
    expect(q(5).context).toBeUndefined()
    expect(q(6).prompt).toBe(plansTr[id].later)
  }
  expect(PLAN_STAGES).toHaveLength(7)
  expect(planQuestion(word('bias'), 0, ctx, '')).toBeNull()
})

it('never switches the technique of a word that was already started', () => {
  const w = word('reluctant')
  const fresh = newWordState('p', w.id)
  expect(techniqueFor(w)).toBe(PLAN)
  expect(techniqueFor(w, { ...fresh, favorite: true })).toBe(PLAN)
  expect(techniqueFor(w, { ...fresh, introducedAt: 1 })).toBe('standard')
  expect(techniqueFor(w, { ...fresh, introducedAt: 1, technique: PLAN })).toBe(PLAN)
  expect(techniqueFor(word('thorough'))).toBe('standard')
  expect(planFor({ ...w, id: 'u-1' })).toBeUndefined()
})

it('counts only the first written review in each window and only words with a recorded technique', () => {
  const start = new Date(2026, 2, 1, 22).getTime()
  const state = (id: string, technique?: 'standard' | typeof PLAN) =>
    ({ ...newWordState('p', id), card: newCard(start), introducedAt: start, technique })
  const base: Attempt = { id: 'x', profileId: 'p', itemId: 'x', at: 0, updatedAt: 0, kind: 'recall-typed', skill: 'vocabulary',
    correct: true, unassisted: true, ms: 1000, context: 'review' }
  let n = 0
  const at = (wordId: string, days: number, patch: Partial<Attempt> = {}) => ({ ...base, id: String(n++), wordId, at: start + days * DAY_MS, ...patch })
  const states = [state('reluctant', PLAN), state('thorough', 'standard'), state('persuade'), state('complain', PLAN)]
  const r = trialResults(states, [
    at('reluctant', 0.05), // Same evening: 23:12.
    at('reluctant', 3, { correct: false }),
    at('reluctant', 0.5), // The next morning, less than 24 hours later.
    at('reluctant', 8, { unassisted: false }),
    at('reluctant', 30, { kind: 'reverse-choice' }),
    at('reluctant', 31),
    at('thorough', 2, { correct: false }),
    at('thorough', 9, { context: 'practice' }),
    at('persuade', 2),
  ])
  expect(r.plan).toEqual({ total: 10, learned: 1, windows: [{ tested: 1, recalled: 1 }, { tested: 1, recalled: 0 }, { tested: 1, recalled: 1 }] })
  expect(r.standard).toEqual({ total: 10, learned: 1, windows: [{ tested: 1, recalled: 0 }, { tested: 0, recalled: 0 }, { tested: 0, recalled: 0 }] })
})
