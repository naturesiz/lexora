import { content } from '../../content/study'
import { sceneFor } from './scenes'
import { splitCloze } from '../../engine/text'
import { OTHER_ORDERS, checkOrder, examplePieces, teachingCues, tileOrder } from './teachingCues'

it.each(['tr', 'en'] as const)('provides a visual cue for every bundled word in %s', lang => {
  // Words added in v0.12.0 teach with sentences in four contexts. Symbol strips are not extended to them.
  const illustrated = content.words.filter(w => sceneFor(w) || teachingCues(w, lang).frames.length)
  expect(illustrated.length).toBeGreaterThanOrEqual(123)
  for (const word of content.words) {
    const { frames, contrasts } = teachingCues(word, lang)
    if (!illustrated.includes(word)) expect(word.examples.length, word.id).toBeGreaterThanOrEqual(4)
    else if (!sceneFor(word)) {
      expect(frames, word.id).toHaveLength(3)
      for (const frame of frames) expect(frame).toMatch(/^\S+ .+/)
    }
    if (word.level === 'B2') expect(new Set(contrasts).size, word.id).toBe(2)
    const { pieces, sentence } = examplePieces(word)
    expect(sentence, word.id).toBe(word.examples[0])
    // At least four movable parts and at most seven, so neither guessing nor clutter carries the exercise.
    expect(pieces.length, word.id).toBeGreaterThanOrEqual(4)
    expect(pieces.length, word.id).toBeLessThanOrEqual(7)
    expect(pieces, word.id).toContain(splitCloze(word.examples[0]!)!.target)
    const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
    expect(plain(pieces.join('')), word.id).toBe(plain(word.examples[0]!))
  }
})

it('keeps the exact target in the example and prevents a solved initial order', () => {
  const word = content.wordById.get('deliberately')!
  const { pieces } = examplePieces(word)
  expect(pieces).toEqual(['he', 'deliberately', 'ignored', 'my', 'message'])
  expect(tileOrder(pieces, () => 0.99)).not.toEqual([0, 1, 2, 3, 4])
  const custom = { ...word, id: 'u-new', examples: [] }
  expect(teachingCues(custom, 'tr').frames).toEqual([])
  expect(examplePieces(custom).pieces.join('')).toBe(word.word)
})

it('judges the finished sentence, keeps a correct opening and accepts a checked alternative order', () => {
  const { pieces, sentence } = examplePieces(content.wordById.get('deliberately')!)
  expect(checkOrder(pieces, pieces, sentence)).toEqual({ verdict: 'example', kept: 5 })
  expect(checkOrder(['he', 'ignored', 'my', 'message', 'deliberately'], pieces, sentence).verdict).toBe('other')
  expect(checkOrder(['he', 'deliberately', 'my', 'ignored', 'message'], pieces, sentence)).toEqual({ verdict: 'wrong', kept: 2 })
  expect(checkOrder(['message', 'he', 'deliberately', 'ignored', 'my'], pieces, sentence)).toEqual({ verdict: 'wrong', kept: 0 })
  // Two identical tiles are interchangeable.
  expect(checkOrder(['the', 'cat', 'the'], ['the', 'cat', 'the']).verdict).toBe('example')
})

it('can build every accepted alternative from the tiles on screen', () => {
  const orders = { gradually: ['my', 'English', 'is', 'getting', 'better', 'gradually'],
    often: ['we', 'go to', 'the beach', 'often', 'in summer'] }
  for (const [id, order] of Object.entries(orders)) {
    const { pieces, sentence } = examplePieces(content.wordById.get(id)!)
    expect(order.toSorted()).toEqual(pieces.toSorted())
    expect(checkOrder(order, pieces, sentence).verdict).toBe('other')
  }
})

it('lists only alternatives that the tiles of a current example can spell', () => {
  const builds = (text: string, tiles: string[]): boolean => !tiles.length ? text === '' : tiles.some((tile, i) =>
    (text === tile || text.startsWith(tile + ' ')) && builds(text.slice(tile.length + 1), tiles.toSpliced(i, 1)))
  const byExample = new Map(content.words.map(w => [w.examples[0], w]))
  for (const [example, orders] of Object.entries(OTHER_ORDERS)) {
    const word = byExample.get(example)
    expect(word, example).toBeDefined()
    const tiles = examplePieces(word!).pieces.map(t => t.toLowerCase())
    for (const order of orders) expect(builds(order.toLowerCase(), tiles), order).toBe(true)
  }
})
