/** Text helpers for cloze generation and answer checking. */

const BRACE = /\{([^}]+)\}/

export function stripBraces(s: string): string {
  return s.replace(/\{([^}]+)\}/g, '$1')
}

/** "She was {reluctant} to…" → { before: "She was ", target: "reluctant", after: " to…" } */
export function splitCloze(example: string): { before: string; target: string; after: string } | null {
  const m = BRACE.exec(example)
  if (!m || m.index === undefined) return null
  return { before: example.slice(0, m.index), target: m[1] ?? '', after: example.slice(m.index + m[0].length) }
}

export function blankOut(example: string): string {
  return example.replace(BRACE, '_____')
}

export function normalizeAnswer(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    // A Turkish keyboard types a dotless ı where English expects i.
    .replace(/ı/g, 'i')
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' -]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0] as number
    dp[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j] as number
      dp[j] = Math.min((dp[j] as number) + 1, (dp[j - 1] as number) + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return dp[b.length] as number
}

export type TypedVerdict = 'correct' | 'typo' | 'wrong'

/** Exact (normalised) = correct; one edit on words of 6+ letters = typo (counted correct, flagged). */
export function checkTyped(input: string, accepted: string[]): TypedVerdict {
  const x = normalizeAnswer(input)
  if (!x) return 'wrong'
  let best = Infinity
  for (const a of accepted) {
    const y = normalizeAnswer(a)
    if (x === y) return 'correct'
    best = Math.min(best, levenshtein(x, y))
    if (y.length >= 6 && best <= 1) return 'typo'
  }
  return 'wrong'
}

/** Tokenise a sentence for the ordering exercise; keeps punctuation attached. */
export function tokenize(sentence: string): string[] {
  return stripBraces(sentence).split(/\s+/).filter(Boolean)
}
