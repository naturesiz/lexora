import { content } from '../../content/study'
import { sceneFor } from './scenes'
import { examplePieces, teachingCues, tileOrder } from './teachingCues'

it.each(['tr', 'en'] as const)('provides a visual cue for every bundled word in %s', lang => {
  for (const word of content.words) {
    const { frames, contrasts } = teachingCues(word, lang)
    if (!sceneFor(word)) {
      expect(frames, word.id).toHaveLength(3)
      for (const frame of frames) expect(frame).toMatch(/^\S+ .+/)
    }
    if (word.level === 'B2') expect(new Set(contrasts).size, word.id).toBe(2)
    const { pieces, sentence } = examplePieces(word)
    expect(sentence, word.id).toBe(word.examples[0])
    expect(pieces.length).toBeGreaterThan(1)
    expect(pieces.join('').replace(/\s/g, ''), word.id).toBe(word.examples[0]!.replace(/[{}\s]/g, ''))
  }
})

it('keeps the exact target in the example and prevents a solved initial order', () => {
  const word = content.wordById.get('deliberately')!
  const { pieces } = examplePieces(word)
  expect(pieces).toEqual(['He', 'deliberately', 'ignored my message.'])
  expect(tileOrder(pieces, () => 0.99)).not.toEqual([0, 1, 2])
  const custom = { ...word, id: 'u-new', examples: [] }
  expect(teachingCues(custom, 'tr').frames).toEqual([])
  expect(examplePieces(custom).pieces.join('')).toBe(word.word)
})
