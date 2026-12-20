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

describe('comprehension checks match their sentence', () => {
  const stop = new Set('the a an is are was were be to of in on at for and or but it its they their them he she his her you your we our my me what why how when where who which does do did that this there here with from by as about not according sentence speaker can could would should will kind true'.split(' '))
  const toks = (s: string) => new Set((s.toLowerCase().replace(/[{}]/g, '').match(/[a-z']+/g) ?? []).filter((x) => x.length > 2 && !stop.has(x)))
  it('no other example overlaps the question more than the one it points at', () => {
    for (const w of content.words) {
      if (!w.check) continue
      const q = toks(`${w.check.q} ${w.check.options[0]}`)
      q.delete(w.word.toLowerCase())
      const score = (e: string) => [...toks(e)].filter((x) => q.has(x)).length
      const own = score(w.examples[w.check.ex ?? 0] ?? '')
      const best = Math.max(...w.examples.map(score))
      expect([w.id, own]).toEqual([w.id, best])
    }
  })
})

it('keeps all study data available without the deferred activities', async () => {
  const { content: study } = await import('./study')
  expect(study.errors).toEqual([])
  expect(study.words).toEqual(content.words)
  expect(study.grammarTopics).toEqual(content.grammarTopics)
  expect(study.grammarItems).toEqual(content.grammarItems)
  expect(study.stories).toEqual(content.stories)
  expect(study.packs.length).toBeLessThan(content.packs.length)
})

it('keeps adjective examples and their Turkish lines paired with the right context', () => {
  const early = content.wordById.get('early')!
  expect(early.pos).toBe('adjective')
  expect(early.examples[0]).toContain('the {early} bus')
  expect(early.examplesTr?.[0]).toContain('otobüs')
  expect(early.examples[early.check!.ex!]).toContain('were {early}')
  expect(early.examplesTr?.[early.check!.ex!]).toContain('dışarıda')
  for (const [id, phrase] of [['meticulous', 'titizlikle'], ['pervasive', 'hemen her alanını'],
    ['esoteric', 'uzmanlık'], ['pernicious', 'fark ettirmeden']] as const) {
    const word = content.wordById.get(id)!
    expect(word.examples[0]).toContain('{' + id + '}')
    expect(word.examplesTr?.[0]).toContain(phrase)
  }
})
