import { describe, expect, it } from 'vitest'
import { content } from '../content'
import { CEFR_LEVELS } from '../content/constants'
import { newCard, review, retrievability, previewIntervals, RATING } from './fsrs'
import { emptyDna, updateDna } from './dna'
import { learningScore } from './learningScore'
import { estimate, thetaToLevel, nextItemIndex, overallLevel, strengthsAndWeaknesses } from './placement'
import { buildDailyPlan } from './dailyPlan'
import { buildLoopQueue, graduationRating, requeueFailed } from './learningLoop'
import { mulberry32, shuffleOptions } from './random'
import { checkTyped, splitCloze, blankOut } from './text'
import * as G from './questions/generate'
import { memoryRadar } from './memoryRadar'
import { topicWeaknesses, confusions } from './mistakes'
import type { Attempt, WordState } from '../db/types'
import { freshWords, rankFresh, selectNewWords } from './wordSelection'

const DAY = 86_400_000

describe('content packs', () => {
  it('load without validation errors', () => {
    expect(content.errors).toEqual([])
  })
  it('have at least 15 words and items for every CEFR level and skill', () => {
    for (const l of CEFR_LEVELS) {
      expect(content.words.filter((w) => w.level === l).length).toBeGreaterThanOrEqual(15)
      expect(content.grammarItems.filter((g) => g.level === l).length).toBeGreaterThanOrEqual(3)
      expect(content.passages.filter((p) => p.level === l).length).toBeGreaterThanOrEqual(1)
      expect(content.listening.filter((x) => x.level === l).length).toBeGreaterThanOrEqual(3)
    }
  })
  it('grammar items reference existing topics and have matching why arrays', () => {
    const topics = new Set(content.grammarTopics.map((t) => t.id))
    for (const g of content.grammarItems) {
      expect(topics.has(g.topic), g.id).toBe(true)
      if (g.why) expect(g.why.length, g.id).toBe(g.options.length)
    }
  })
  it('scenario nodes link to existing nodes', () => {
    for (const s of content.scenarios) {
      expect(s.nodes[s.start]).toBeDefined()
      for (const n of Object.values(s.nodes)) for (const c of n.choices) expect(s.nodes[c.next], `${s.id}:${c.next}`).toBeDefined()
    }
  })
})

describe('FSRS wrapper', () => {
  const t0 = Date.UTC(2026, 0, 1)
  it('schedules Good later than Again', () => {
    const c = newCard(t0)
    const p = previewIntervals(c, t0)
    expect(p[1]).toBeLessThan(p[3])
    expect(p[3]).toBeLessThanOrEqual(p[4])
  })
  it('retrievability decays over time', () => {
    let c = review(newCard(t0), RATING.good, t0)
    c = review(c, RATING.good, c.due)
    const r1 = retrievability(c, c.due)
    const r2 = retrievability(c, c.due + 30 * DAY)
    expect(r1).not.toBeNull()
    expect(r2!).toBeLessThan(r1!)
  })
  it('new cards have no recall probability', () => {
    expect(retrievability(newCard(t0), t0)).toBeNull()
  })
})

describe('Word DNA & learning score', () => {
  it('is 0 for unseen words and grows with evidence', () => {
    expect(learningScore({ dna: emptyDna(), card: null }).score).toBe(0)
    let dna = emptyDna()
    for (const k of ['meaning-choice', 'recall-typed', 'listening-word', 'cloze'] as const) {
      for (let i = 0; i < 3; i++) dna = updateDna(dna, k, true)
    }
    const s = learningScore({ dna, card: null })
    expect(s.score).toBe(80) // all four channels full, no retention yet
    expect(s.parts.retention).toBe(0)
  })
  it('wrong answers lower a channel', () => {
    let dna = updateDna(emptyDna(), 'recall-typed', true)
    const before = dna.recall.ema
    dna = updateDna(dna, 'recall-typed', false)
    expect(dna.recall.ema).toBeLessThan(before)
  })
})

describe('adaptive placement', () => {
  it('maps all-correct to a high level and all-wrong to A1', () => {
    const hi = estimate([1, 2, 3, 4, 5, 6, 6].map((b) => ({ b, correct: true, guess: 0.25 })))
    const lo = estimate([1, 1, 2, 2, 3, 3].map((b) => ({ b, correct: false, guess: 0.25 })))
    expect(['C1', 'C2']).toContain(thetaToLevel(hi.theta))
    expect(thetaToLevel(lo.theta)).toBe('A1')
  })
  it('picks harder items after correct answers', () => {
    const items = [1, 2, 3, 4, 5, 6].map((b) => ({ b }))
    const e1 = estimate([{ b: 3, correct: true, guess: 0.25 }])
    const e2 = estimate([{ b: 3, correct: false, guess: 0.25 }])
    const i1 = nextItemIndex(items, new Set([2]), e1.theta, () => 0)!
    const i2 = nextItemIndex(items, new Set([2]), e2.theta, () => 0)!
    expect(items[i1]!.b).toBeGreaterThan(items[i2]!.b)
  })
  it('reports per-skill strengths and weaknesses', () => {
    const r = strengthsAndWeaknesses([
      { skill: 'vocabulary', level: 'B2', theta: 4.2 }, { skill: 'grammar', level: 'A2', theta: 2.1 },
      { skill: 'reading', level: 'B1', theta: 3.2 }, { skill: 'listening', level: 'B1', theta: 3.0 },
    ])
    expect(r.strengths).toContain('vocabulary')
    expect(r.weaknesses).toContain('grammar')
    expect(overallLevel([{ skill: 'vocabulary', level: 'B1', theta: 3 }])).toBe('B1')
  })
})

describe('question engine', () => {
  const ctx = { pool: content.words, lang: 'en' as const, rng: mulberry32(7) }
  const w = content.wordById.get('reluctant')!
  it('meaning choice contains the answer once among unique options', () => {
    const q = G.meaningChoice(w, ctx)
    expect(q.options).toContain(w.tr)
    expect(new Set(q.options).size).toBe(q.options!.length)
    expect(q.options!.filter((o) => o === q.answer)).toHaveLength(1)
  })
  it.each([2, 3, 4])('can place the correct answer in every position with %i options', (count) => {
    const authored = ['answer', 'b', 'c', 'd'].slice(0, count)
    const rng = mulberry32(7)
    const positions = new Set<number>()
    for (let i = 0; i < 64; i++) {
      const options = shuffleOptions(authored, rng)
      expect(options).toHaveLength(count)
      expect(new Set(options)).toEqual(new Set(authored))
      positions.add(options.indexOf('answer'))
    }
    expect(positions).toEqual(new Set(authored.map((_, i) => i)))
    expect(authored).toEqual(['answer', 'b', 'c', 'd'].slice(0, count))
  })
  it('builds cloze from braces', () => {
    expect(splitCloze('She was {reluctant} to go.')!.target).toBe('reluctant')
    expect(blankOut('She was {reluctant} to go.')).toBe('She was _____ to go.')
    const q = G.cloze(w, ctx)!
    expect(q.prompt).toContain('_____')
    expect(q.options).toContain('reluctant')
  })
  it('every word can produce every core loop question', () => {
    for (const word of content.words) {
      expect(G.meaningChoice(word, ctx).options!.length).toBeGreaterThanOrEqual(3)
      expect(G.cloze(word, ctx)).not.toBeNull()
      expect(G.clozeContext(word, ctx)).not.toBeNull()
      expect(G.recallTyped(word, ctx).answer).toBe(word.word)
    }
  })
  it('explains wrong distractors', () => {
    const q = G.meaningChoice(w, ctx)
    const wrong = q.options!.find((o) => o !== q.answer)!
    expect(q.whyWrong![wrong]).toBeTruthy()
  })
  it('accepts typos on longer words only', () => {
    expect(checkTyped('Reluctant ', ['reluctant'])).toBe('correct')
    expect(checkTyped('reluctnt', ['reluctant'])).toBe('typo')
    expect(checkTyped('bay', ['buy'])).toBe('wrong')
  })
  it('word formation uses family data', () => {
    const q = G.wordFormation(w, ctx)!
    expect(['reluctance', 'reluctantly']).toContain(q.answer)
  })
})

describe('learning loop', () => {
  it('interleaves words and puts presentation first', () => {
    const q = buildLoopQueue(['a', 'b'])
    expect(q.slice(0, 4)).toEqual([{ wordId: 'a', stage: 0 }, { wordId: 'b', stage: 0 }, { wordId: 'a', stage: 1 }, { wordId: 'b', stage: 1 }])
  })
  it('requeues failed steps later, not immediately', () => {
    const q = requeueFailed([{ wordId: 'x', stage: 2 }, { wordId: 'y', stage: 2 }, { wordId: 'z', stage: 2 }, { wordId: 'w', stage: 2 }], { wordId: 'a', stage: 1 })
    expect(q.findIndex((s) => s.wordId === 'a')).toBe(3)
  })
  it('grades graduation by errors', () => {
    expect(graduationRating(0)).toBe(3)
    expect(graduationRating(1)).toBe(2)
    expect(graduationRating(3)).toBe(1)
  })
})

describe('daily plan', () => {
  const base = { dueCount: 0, fadingCount: 0, newWordsGoal: 8, newWordsAvailable: 100, dailyMinutes: 15, weakestSkill: null, weakTopic: null, hasPlacement: true, doneToday: { reviews: 0, newWords: 0, answers: [] } }
  it('suggests new words when there is no backlog', () => {
    const p = buildDailyPlan(base)
    expect(p.find((i) => i.kind === 'learn')!.count).toBe(8)
  })
  it('throttles new words when reviews pile up', () => {
    const p = buildDailyPlan({ ...base, dueCount: 120 })
    expect(p.find((i) => i.kind === 'learn')).toBeUndefined()
    expect(p[0]!.kind).toBe('review')
  })
  it('asks for placement first when missing', () => {
    expect(buildDailyPlan({ ...base, hasPlacement: false })[0]!.kind).toBe('placement')
  })
})

describe('memory radar & mistakes', () => {
  it('ranks overdue words above fresh ones', () => {
    const t0 = Date.UTC(2026, 0, 1)
    const mk = (id: string, reviewedAgo: number): WordState => {
      const card = review(review(newCard(t0 - reviewedAgo - DAY), 3, t0 - reviewedAgo - DAY), 3, t0 - reviewedAgo)
      return { profileId: 'p', wordId: id, status: 'review', stage: 7, card, due: card.due, dna: emptyDna(), favorite: false, introducedAt: t0, updatedAt: t0 }
    }
    const pts = memoryRadar([mk('fresh', 0), mk('old', 40 * DAY)], t0)
    expect(pts[0]!.wordId).toBe('old')
    expect(pts[0]!.zone).not.toBe('safe')
  })
  it('finds repeated grammar mistakes and confusions', () => {
    const now = Date.now()
    const a = (correct: boolean, topic = 'present-perfect-vs-past-simple'): Attempt => ({ id: Math.random().toString(), profileId: 'p', at: now, kind: 'grammar', skill: 'grammar', itemId: 'x', topic, correct, ms: 1000, context: 'practice', updatedAt: now, chosen: 'lend', expected: 'borrow' })
    const t = topicWeaknesses([a(false), a(false), a(true), a(true, 'articles')])
    expect(t[0]!.topic).toBe('present-perfect-vs-past-simple')
    expect(confusions([a(false), a(false)])[0]).toMatchObject({ expected: 'borrow', chosen: 'lend', count: 2 })
  })
})

describe('new word selection', () => {
  it('prefers the learner level, then one above', () => {
    const count = content.words.filter((w) => w.level === 'B1').length
    const picked = selectNewWords(content.words, new Map(), 'B1', [], count + 1)
    expect(picked.slice(0, count).every((w) => w.level === 'B1')).toBe(true)
    expect(picked[count]!.level).toBe('B2')
  })
})

describe('distractors never share a meaning with the target', () => {
  it('meaning-choice options have distinct Turkish senses', async () => {
    const { content } = await import('../content')
    const { meaningChoice } = await import('./questions/generate')
    const { mulberry32 } = await import('./random')
    const rng = mulberry32(7)
    for (const w of content.words) {
      const q = meaningChoice(w, { pool: content.words, lang: 'tr', rng })
      const norm = (o: string) => o.toLocaleLowerCase('tr').replace(/\([^)]*\)/g, '').split(/[;,/]/).map((x) => x.trim()).filter(Boolean)
      const target = new Set(norm(w.tr))
      const clash = (q.options ?? []).filter((o) => o !== w.tr).flatMap(norm).filter((x) => target.has(x))
      expect([w.id, clash]).toEqual([w.id, []])
    }
  })
})

describe('requeueFailed', () => {
  it('returns a new step object even when it is the only step left (no stuck "Continue")', async () => {
    const { requeueFailed } = await import('./learningLoop')
    const step = { wordId: 'decide', stage: 6 }
    const next = requeueFailed([], step)
    expect(next).toHaveLength(1)
    expect(next[0]).not.toBe(step)
    expect(next[0]).toMatchObject({ wordId: 'decide', stage: 6, attempt: 1 })
  })
})

it.each([120, 300, 301, 1200])('counts all %i eligible words without truncating the preview pool', size => {
  const words = Array.from({ length: size }, (_, i) => ({ ...content.words[0]!, id: String(i) }))
  const states = new Map<string, WordState>()
  const fresh = freshWords(words, states)
  expect(fresh).toHaveLength(size)
  expect(rankFresh(fresh, states, null, [], 5)).toEqual(words.slice(0, 5))
})
