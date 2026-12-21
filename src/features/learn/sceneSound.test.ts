import { expect, it } from 'vitest'
import { scenes } from './scenes'
import { cues, renderScene, sampleRate } from './sceneSound'

it('renders four seconds of bounded audio for every scene with an effect', () => {
  const withSound = scenes.filter(s => cues[s.id])
  expect(withSound).toHaveLength(39)
  for (const { id } of withSound) {
    for (const [time, , , length] of cues[id]!) expect(time + length).toBeLessThanOrEqual(4)
    const samples = renderScene(id)
    expect(samples.length).toBe(sampleRate * 4)
    const peak = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0)
    expect(peak).toBeGreaterThan(0.01)
    expect(peak).toBeLessThan(0.75)
  }
})

it('leaves silence between the two dungeon impacts and skips absent calendar days', () => {
  expect(cues.dungeon!.map(c => c[0])).toEqual([1.32, 2.4])
  const samples = renderScene('dungeon')
  expect(samples.slice(0, 1.32 * sampleRate).some(Boolean)).toBe(false)
  expect(samples.slice(2.2 * sampleRate, 2.4 * sampleRate).some(Boolean)).toBe(false)
  expect(cues.always).toHaveLength(7)
  expect(cues.often).toHaveLength(5)
})
