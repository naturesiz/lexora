import { content } from './index'

it('asks about the period up to now without a competing habitual or simple past reading', () => {
  const q = content.grammarItems.find(i => i.id === 'g-b1-3')!
  expect(q.prompt).toContain('since')
  expect(q.options[0]).toBe('Have / eaten')
  expect(q.options).not.toContain('Did / eat')
  expect(q.options).not.toContain('Do / eat')
  expect(q.why).toHaveLength(q.options.length)
})

it('grounds the negative deduction in simultaneous locations', () => {
  const q = content.grammarItems.find(i => i.id === 'g-b2-5')!
  expect(q.prompt).toContain('right now')
  expect(q.prompt).toContain('home in London')
  expect(q.options[0]).toBe("can't")
  expect(q.options).not.toContain("mustn't")
  expect(q.why).toHaveLength(q.options.length)
})

it('does not guess a type of bad weather', () => {
  const w = content.wordById.get('weather')!
  expect(w.examples[w.check!.ex ?? 0]).toContain('bad {weather}')
  expect(w.check!.options[0]).toMatch(/bad weather/i)
})

it('distinguishes a poor reception from open hostility', () => {
  const q = content.listening.find(i => i.id === 'l-c2-extra-1')!
  expect(q.options[0]).toMatch(/worse than lukewarm/i)
  expect(q.explanation).toContain('Half the delegates walked out')
  expect(q.audio).toContain('Half the delegates walked out')
})
