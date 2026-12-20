import { expect, it } from 'vitest'
import { SKILLS, type Skill } from '../../db/types'
import { estimate, ITEMS_PER_SKILL, nextItemIndex, overallLevel, placementBand, thetaToLevel, type Response } from '../../engine/placement'
import { mulberry32 } from '../../engine/random'
import { buildBanks, followUp } from './banks'

const banks = buildBanks('en')
function simulate(seed: number, answer: (s: Skill, i: number) => boolean) {
  const rng = mulberry32(seed)
  const used: Record<Skill, Set<number>> = { grammar: new Set(), vocabulary: new Set(), reading: new Set(), listening: new Set() }
  const responses: Record<Skill, Response[]> = { grammar: [], vocabulary: [], reading: [], listening: [] }
  for (const s of SKILLS) {
    for (let i = 0; i < ITEMS_PER_SKILL[s]; i++) {
      const index = nextItemIndex(banks[s], used[s], estimate(responses[s]).theta, rng)!
      used[s].add(index)
      const { b, guess } = banks[s][index]!
      responses[s].push({ b, guess, correct: answer(s, i) })
    }
  }
  const extra = followUp(banks, used, responses, rng)
  return { responses, extra, used }
}

function results(responses: Record<Skill, Response[]>) {
  return SKILLS.map(skill => {
    const { theta, se } = estimate(responses[skill])
    return { skill, theta, se, level: thetaToLevel(theta) }
  })
}

it('offers no advanced probes after zero or alternating answers and isolates skills', () => {
  expect(simulate(1, () => false).extra).toEqual([])
  expect(simulate(2, (_, i) => i % 2 === 0).extra).toEqual([])
  const mixed = simulate(3, s => s === 'reading')
  expect(mixed.extra.map(p => p.skill)).toEqual(['reading', 'reading'])
  expect(placementBand(4.4, 0.9)).toBe('B2–C1')
  expect(placementBand(6, 1)).toBe('C1–C2')
  expect(placementBand(1, 0.3)).toBe('A1')
})

it('checks unseen C1 and C2 sources with the real bank and scores evidence rather than adding a bonus', () => {
  for (let seed = 0; seed < 100; seed++) {
    const { used, responses, extra } = simulate(seed, () => true)
    const initial = results(responses)
    const missed = structuredClone(responses)
    for (const s of SKILLS) {
      const probes = extra.filter(x => x.skill === s)
      expect(probes.map(x => x.item.b)).toEqual([5, 6])
      const seen = new Set([...used[s]].map(i => banks[s][i]!.source))
      for (const { item, q } of probes) {
        expect(seen.has(item.source)).toBe(false)
        seen.add(item.source)
        expect(q.options).toContain(q.answer)
        expect(q.options?.length).toBe(1 / item.guess)
        responses[s].push({ b: item.b, guess: item.guess, correct: true })
        missed[s].push({ b: item.b, guess: item.guess, correct: false })
      }
    }
    const high = results(responses)
    expect(overallLevel(initial)).toBe('C1')
    expect(overallLevel(high)).not.toBe('C2')
    expect(high.every((x, i) => x.theta > initial[i]!.theta)).toBe(true)
    expect(results(missed).every((x, i) => x.theta < initial[i]!.theta)).toBe(true)
    if (seed === 0) console.log('Perfect base / extra', initial.map(x => x.level), high.map(x => x.level))
  }
})
