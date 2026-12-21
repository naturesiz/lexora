import type { SceneId } from './scenes'

// Seconds from the start of the four-second SVG. The sound is synthesized
// locally, with no recordings, microphone access or user data.
type Timbre = 'metal' | 'wood' | 'bell' | 'soft' | 'hiss' | 'drop'
type Cue = [time: number, timbre: Timbre, hz: number, duration: number]
const ticks = (days: number[]): Cue[] => days.map(i => [0.4 + 0.48 * i, 'wood', 510, 0.09])
const steps = (notes: number[], step = 0.38): Cue[] =>
  notes.map((hz, i) => [0.75 + i * step, 'soft', hz, 0.42])

/** Only these scenes have an effect. The others play silently. */
export const cues: Partial<Record<SceneId, Cue[]>> = {
  dungeon: [[1.32, 'metal', 339, 0.86], [2.4, 'metal', 775, 1.28]],
  cheap: [[1.65, 'metal', 960, 0.34], [2.3, 'bell', 1320, 0.56]],
  buy: [[1.6, 'metal', 850, 0.28], [2.4, 'wood', 360, 0.18], [2.65, 'hiss', 1800, 0.53]],
  morning: [2.4, 2.8, 3.2, 3.6].map(t => [t, 'bell', 880, 0.34]),
  family: steps([262, 330, 392, 523], 0.6),
  hungry: [[0.6, 'drop', 125, 0.66], [2.35, 'drop', 98, 0.77]],
  expensive: Array.from({ length: 12 }, (_, i) => [0.64 + i * 0.22, 'metal', 680 + i * 32, 0.27]),
  ticket: [[1.4, 'hiss', 2300, 0.85], [2.72, 'soft', 880, 0.19]],
  always: ticks([0, 1, 2, 3, 4, 5, 6]),
  often: ticks([0, 1, 3, 4, 6]),
  busy: Array.from({ length: 6 }, (_, i) => [0.8 + i * 0.4, 'wood', 230 + 13 * i, 0.16]),
  weather: Array.from({ length: 17 }, (_, i) => [2 + i * 0.105, 'drop', 450 + i * 153 % 550, 0.14]),
  kitchen: [[0.84, 'hiss', 2600, 2.2], [3.13, 'metal', 312, 0.49]],
  quiet: [[0.1, 'hiss', 1600, 1.75]],
  early: steps([659, 988, 784], 0.26),
  open: [[0.5, 'wood', 240, 0.14], [0.6, 'drop', 340, 1.3], [3.1, 'wood', 195, 0.17]],
  easy: [[2.45, 'wood', 407, 0.12], [2.76, 'bell', 659, 0.52]],
  tired: [[0.4, 'hiss', 510, 1.1], [2.9, 'wood', 120, 0.24]],
  friend: steps([440, 554, 659], 0.83),
  slow: [[0.35, 'wood', 330, 0.19], [2.95, 'wood', 330, 0.19]],
  wash: [[1.35, 'hiss', 3300, 2.5], [1.9, 'drop', 720, 0.22], [2.52, 'drop', 890, 0.24]],
  invite: [[0.54, 'hiss', 2300, 1.04], [3.2, 'bell', 740, 0.66]],
  journey: Array.from({ length: 16 }, (_, i) => [0.09 + i * 0.24, 'wood', i % 2 ? 125 : 210, 0.14]),
  careful: [[0.63, 'hiss', 580, 2.35], [3.69, 'bell', 980, 0.25]],
  receipt: Array.from({ length: 20 }, (_, i) => [0.52 + i * 0.14, 'hiss', 1520, 0.09]),
  crowded: Array.from({ length: 11 }, (_, i) => [0.45 + i * 0.24, 'wood', 170 + (i % 4) * 37, 0.14]),
  healthy: [[1.87, 'wood', 235, 0.15], [2.43, 'wood', 295, 0.14], [3.06, 'bell', 660, 0.56]],
  arrive: [[0.1, 'hiss', 1100, 2.5], [2.7, 'bell', 659, 0.6], [3.22, 'bell', 523, 0.7]],
  improve: steps([330, 415, 494, 659], 0.64),
  dangerous: [[1.7, 'drop', 420, 1.47], [3.25, 'wood', 112, 0.33]],
  deliberately: [[0.75, 'bell', 880, 0.4], [1.9, 'wood', 480, 0.1], [2.9, 'soft', 262, 0.7]],
  reluctant: [[0.5, 'wood', 190, 0.2], [1.05, 'wood', 180, 0.2], [2.55, 'wood', 165, 0.24], [3.5, 'wood', 150, 0.28]],
  borrow: [[0.5, 'hiss', 1500, 0.6], [1.2, 'soft', 523, 0.4], [2.8, 'hiss', 1500, 0.6], [3.5, 'soft', 392, 0.4]],
  persuade: [[0.4, 'soft', 392, 0.4], [1.2, 'soft', 440, 0.4], [2, 'soft', 523, 0.4], [3, 'bell', 659, 0.7]],
  avoid: [0.3, 0.75, 1.2, 1.65, 2.1, 2.55, 3, 3.45].map((t, i) => [t, 'wood', i % 2 ? 230 : 260, 0.12]),
  struggle: [[0.6, 'hiss', 420, 0.6], [1.6, 'hiss', 420, 0.8], [2.8, 'hiss', 380, 1], [3.6, 'wood', 110, 0.3]],
  diminish: [[0.5, 'bell', 392, 0.9], [1.5, 'soft', 392, 0.6], [2.4, 'soft', 330, 0.4], [3.2, 'soft', 262, 0.25]],
  vulnerable: [[1.55, 'wood', 420, 0.16], [1.7, 'wood', 390, 0.14], [3.1, 'drop', 190, 0.5], [3.25, 'drop', 160, 0.5]],
  bias: [[0.5, 'metal', 700, 0.3], [1.2, 'wood', 200, 0.2], [2.5, 'metal', 420, 0.8]],
}

export const sampleRate = 22050
export function renderScene(id: SceneId) {
  const samples = new Float32Array(4 * sampleRate)
  let seed = 17
  for (const [time, type, hz, duration] of cues[id] ?? []) {
    const start = Math.round(time * sampleRate)
    let noise = 0
    for (let i = 0; i < duration * sampleRate; i++) {
      const t = i / sampleRate
      const fraction = t / duration
      const phase = 2 * Math.PI * hz * t
      const attack = Math.min(1, t / 0.004)
      const envelope = attack * Math.exp(-6 * fraction) * (1 - fraction)
      let signal: number
      if (type === 'hiss') {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        noise += (seed / 2147483648 - 1 - noise) * Math.min(1, hz / 3800)
        signal = 0.14 * noise * attack * (1 - fraction)
      } else if (type === 'metal' || type === 'bell') {
        const ratio = type === 'metal' ? 2.73 : 2.01
        signal = 0.13 * envelope * (Math.sin(phase) + 0.54 * Math.sin(phase * ratio)
          + 0.36 * Math.sin(phase * 4.17) * Math.exp(-32 * t))
      } else if (type === 'wood') {
        signal = 0.22 * envelope * (Math.sin(phase) + 0.28 * Math.sin(phase * 1.73))
      } else {
        signal = 0.16 * envelope * Math.sin(type === 'drop' ? phase * (1 - 0.38 * fraction) : phase)
      }
      samples[start + i] = (samples[start + i] ?? 0) + signal
    }
  }
  return samples
}
