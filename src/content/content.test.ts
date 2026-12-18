import { content } from './index'

describe('content translations', () => {
  it('every word has one Turkish line per example (when present)', () => {
    for (const w of content.words) {
      if (w.examplesTr) expect([w.id, w.examplesTr.length]).toEqual([w.id, w.examples.length])
    }
    expect(content.words.every((w) => w.examplesTr && w.examplesTr.length > 0)).toBe(true)
  })
  it('every story has one Turkish paragraph per paragraph (when present)', () => {
    for (const s of content.stories) {
      if (s.paragraphsTr) expect([s.id, s.paragraphsTr.length]).toEqual([s.id, s.paragraphs.length])
    }
  })
})

describe('content integrity', () => {
  it('comprehension checks point at an existing example', () => {
    for (const w of content.words) {
      if (w.check) expect([w.id, w.examples[w.check.ex ?? 0] !== undefined]).toEqual([w.id, true])
    }
  })
  it('content packs load without validation errors', () => {
    expect(content.errors).toEqual([])
  })
})
