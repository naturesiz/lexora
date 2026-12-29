import { PAIRS, TRIAL_ORDER } from '../engine/teachingTrial'
import { stripBraces } from '../engine/text'
import { dayMarks } from '../engine/week'
import { CEFR_LEVELS } from './constants'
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

describe('answer options do not give the answer away', () => {
  // Three options: chance is one in three. Before v0.12.0 the longest option was right in 77% of the word checks.
  const share = (sets: string[][]) => sets.filter(([right = '', ...wrong]) => wrong.every(o => o.length < right.length)).length / sets.length
  it.each([
    ['word checks', () => content.words.flatMap(w => w.check ? [w.check.options] : [])],
    ['reading', () => content.passages.flatMap(p => p.questions.map(q => q.options))],
    ['listening', () => content.listening.map(x => x.options)],
    ['stories', () => content.stories.flatMap(s => s.questions.map(q => q.options))],
    ['seven-day sets', () => content.weeks.flatMap(s => s.days.map(d => d.question.options))],
  ] as const)('the longest option is about as often right as chance: %s', (_, sets) => {
    expect(share(sets())).toBeGreaterThan(0.2)
    expect(share(sets())).toBeLessThan(0.42)
  })
  it('never repeats an option', () => {
    for (const w of content.words) if (w.check) expect(new Set(w.check.options).size, w.id).toBe(w.check.options.length)
  })
  it('no wrong option only extends another one ("Bored" / "Bored and tired")', () => {
    const sets = [...content.words.flatMap(w => w.check ? [w.check.options] : []), ...content.passages.flatMap(p => p.questions.map(q => q.options)), ...content.listening.map(x => x.options)]
    expect(sets.filter(([, ...wrong]) => wrong.some(a => wrong.some(b => a !== b && b.startsWith(`${a} `))))).toEqual([])
  })
})

it('every word outside the teaching trial has six contexts, each used once in the whole bank', () => {
  const frozen = new Set(PAIRS.flat() as string[])
  for (const w of content.words) if (!frozen.has(w.id)) expect(w.examples.length, w.id).toBeGreaterThanOrEqual(6)
  const all = content.words.flatMap(w => [...w.examples, ...(w.transfer ? [w.transfer.text] : [])]).map(e => e.replace(/[{}]/g, ''))
  expect(new Set(all).size).toBe(all.length)
  // The words of the trial must not change while it runs.
  for (const id of frozen) expect(content.wordById.get(id)!.examples, id).toHaveLength(2)
})

it('offers twenty listening texts at every level, half of them longer than a sentence or two', () => {
  for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
    const items = content.listening.filter(l => l.level === level)
    expect(items.length, level).toBeGreaterThanOrEqual(20)
    expect(items.filter(l => l.audio.split(' ').length >= 18).length, level).toBeGreaterThanOrEqual(10)
  }
  expect(new Set(content.listening.map(l => l.audio)).size).toBe(content.listening.length)
})

it('gives every level a seven-day set, with each word marked once a day in a sentence of its own', () => {
  const used = content.weeks.flatMap(s => s.words)
  expect(new Set(used).size).toBe(used.length)
  expect(CEFR_LEVELS.filter(l => !content.weeks.some(s => s.level === l))).toEqual([])
  for (const s of content.weeks) {
    for (const id of s.words) {
      expect(content.wordById.get(id)?.level, id).toBe(s.level)
      expect(TRIAL_ORDER).not.toContain(id)
    }
    s.days.forEach((d, i) => {
      const marks = dayMarks(s, i, content.wordById)
      const label = `${s.id} ${i + 1}`
      expect(marks.map(m => m.wordId).sort(), label).toEqual([...s.words].sort())
      expect(new Set(marks.map(m => stripBraces(m.sentence))).size, label).toBe(3)
      expect(new Set(d.question.options).size, label).toBe(3)
      // The gap must not be readable elsewhere in its sentence.
      for (const m of marks) expect(m.sentence.replace(/\{.*\}/, '').toLowerCase(), label).not.toContain(m.wordId.replace(/e$/, ''))
    })
  }
})
