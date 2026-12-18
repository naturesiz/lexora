/** Randomness helpers. Pass a custom `rng` in tests for determinism. */
export type Rng = () => number

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher–Yates; returns a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = a[i] as T
    a[i] = a[j] as T
    a[j] = tmp
  }
  return a
}

/** Shuffle options but never return them in the authored order when avoidable (authored order puts the answer first). */
export function shuffleOptions<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  if (items.length < 2) return items.slice()
  for (let i = 0; i < 5; i++) {
    const s = shuffle(items, rng)
    if (s[0] !== items[0]) return s
  }
  const s = items.slice(1)
  s.push(items[0] as T)
  return s
}

export function sample<T>(items: readonly T[], n: number, rng: Rng = Math.random): T[] {
  return shuffle(items, rng).slice(0, n)
}

export function pick<T>(items: readonly T[], rng: Rng = Math.random): T | undefined {
  return items.length ? items[Math.floor(rng() * items.length)] : undefined
}
