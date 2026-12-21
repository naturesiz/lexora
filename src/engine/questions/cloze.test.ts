import { content } from '../../content'
import { mulberry32 } from '../random'
import { splitCloze } from '../text'
import { cloze } from './generate'

const pool = content.words
const word = (id: string) => content.wordById.get(id)!

it('disambiguates frequency and state without exposing the full translation', () => {
  for (const id of ['always', 'often', 'busy']) {
    const w = word(id)
    const q = cloze(w, { pool, rng: mulberry32(42), lang: 'tr' })!
    expect(q.context).toBe(w.tr)
    expect(q.context).not.toBe(q.translation)
    expect(q.options).toContain(q.answer)
  }
})

it('matches case and inflection and keeps feedback tied to the displayed form', () => {
  for (const [id, pattern] of [['wash', /^[A-Z]/], ['achieve', /ed$/], ['require', /s$/]] as const) {
    const q = cloze(word(id), { pool, rng: mulberry32(7), lang: 'en' })!
    expect(q.options!.length).toBeGreaterThanOrEqual(3)
    for (const option of q.options!) {
      expect(option).toMatch(pattern)
      if (option !== q.answer) expect(q.whyWrong?.[option]).toBeTruthy()
    }
  }
})

it('keeps the marked answer and a unique option set across all levels and both examples', () => {
  for (const w of pool) for (const [i, example] of w.examples.entries()) {
    const q = cloze(w, { pool, rng: mulberry32(31 + i), lang: 'en', example: i })!
    expect(q.answer).toBe(splitCloze(example)!.target)
    expect(q.context).toBe(w.tr)
    if (q.format === 'typed') continue
    const options = q.options!.map(s => s.toLowerCase())
    expect(options.length).toBeGreaterThanOrEqual(3)
    expect(new Set(options).size).toBe(options.length)
    expect(q.options).toContain(q.answer)
  }
})

it('uses typed recall when the pool lacks two suitable distractors', () => {
  const w = word('busy')
  const same = { ...w, id: 'alt', word: 'occupied', tr: 'meşgul' }
  const q = cloze(w, { pool: [w, same, word('wash')], lang: 'tr' })!
  expect(q.format).toBe('typed')
  expect(q.options).toBeUndefined()
  expect(q.accept).toEqual(['busy'])
})
