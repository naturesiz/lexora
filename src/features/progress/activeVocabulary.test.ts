import { expect, it } from 'vitest'
import { newWordState } from '../../db/defaults'
import { channelStrength, emptyDna, updateDna } from '../../engine/dna'
import { newCard, review } from '../../engine/fsrs'
import { learningScore, stabilityStrength } from '../../engine/learningScore'
import { vocabularyTotals } from './analytics'

it('counts active words only after three attempts and sufficient recent recall', () => {
  const now = Date.now()
  const state = { ...newWordState('p', 'cat'), card: review(newCard(now), 3, now) }
  for (let i = 0; i <= 3; i++) {
    expect(channelStrength(state.dna.recall)).toBeCloseTo(i / 3)
    expect(vocabularyTotals([state], now).active).toBe(Number(i === 3))
    if (i < 3) state.dna = updateDna(state.dna, 'recall-typed', true, now)
  }
  state.dna = updateDna(state.dna, 'recall-typed', false, now)
  expect(vocabularyTotals([state], now).active).toBe(0)
  state.dna = updateDna(state.dna, 'recall-typed', true, now)
  expect(vocabularyTotals([state], now).active).toBe(1)
})

it('does not assign an aggregate match outcome to individual words or change score weights', () => {
  const dna = emptyDna()
  for (const correct of [false, true]) expect(updateDna(dna, 'matching', correct)).toBe(dna)
  const full = { n: 3, ema: 1, correct: 3, lastAt: 1 }
  const score = learningScore({ dna: { recall: full, recognition: full, listening: full, usage: full }, card: null })
  expect(score.parts).toEqual({ recognition: 20, recall: 25, listening: 15, usage: 20, retention: 0 })
  expect(stabilityStrength(59)).toBeLessThan(1)
  expect(stabilityStrength(60)).toBe(1)
  expect(stabilityStrength(100)).toBe(1)
})
