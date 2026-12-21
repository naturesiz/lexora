import { expect, it } from 'vitest'
import { content } from '../content'
import { LAST_STAGE, questionForStep } from './learningLoop'
import { clozeContext } from './questions/generate'
import { mulberry32 } from './random'
import { stripBraces } from './text'

const ctx = { pool: content.words, lang: 'tr' as const, rng: mulberry32(3) }

it('never repeats a sentence in neighbouring steps and keeps most steps on fresh sentences', () => {
  for (const w of content.words.filter(x => x.examples.length >= 4)) {
    const taught = stripBraces(w.examples[0]!)
    const heard = Array.from({ length: LAST_STAGE }, (_, i) => questionForStep(w, i + 1, ctx)!)
      .filter(q => ['comprehension', 'cloze', 'listening-sentence', 'cloze-context', 'ordering'].includes(q.kind)).map(q => q.audio!)
    // understand, use, hear, transfer
    expect(heard, w.id).toHaveLength(4)
    expect(new Set(heard).size, w.id).toBe(4)
    expect(heard[1], w.id).not.toBe(taught)
    expect(heard[3], w.id).not.toBe(taught)
  }
})

it('shows different sentences in later reviews', () => {
  const w = content.wordById.get('journey')!
  const seen = new Set(Array.from({ length: 60 }, () => clozeContext(w, ctx)!.prompt))
  expect(seen.size).toBe(w.examples.length)
})
