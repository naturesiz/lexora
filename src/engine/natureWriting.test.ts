import { content } from '../content/study'
import { newWordState } from '../db/defaults'
import { newCard } from './fsrs'
import { checkDraft, storyFor, writingTargets } from './natureWriting'

const word = (id: string) => content.wordById.get(id)!
const trio = ['family', 'morning', 'hungry'].map(word)

it('collects only active Nature graduates of the local day across sessions', () => {
  const states = trio.map(w => ({ ...newWordState('p', w.id), card: newCard(0), natureDay: '2026-12-21' }))
  states[0]!.natureDay = '2026-12-20'
  states[1]!.status = 'suspended'
  expect(writingTargets(trio, new Map(states.map(s => [s.wordId, s])), '2026-12-21')).toEqual([word('hungry')])
})

it('selects the strongest overlap regardless of order and allows examples alone', () => {
  expect(storyFor(['ticket', 'morning', 'family'].map(word), content.stories)?.id).toBe('nature-family')
  expect(storyFor([{ ...word('family'), id: 'custom' }], content.stories)).toBeUndefined()
})

it('requires whole words, accepts marked forms and flags a bare list', () => {
  expect(checkDraft(trio, 'FAMILY, morning, hungry hungry!')).toEqual({ missing: [], hasContext: false })
  expect(checkDraft(trio, 'My family is hungry on mornings.').missing).toEqual([word('morning')])
  expect(checkDraft([{ ...word('family'), examples: ['Two {families} met.'] }], 'Families meet.').missing).toEqual([])
})

it('pairs each mini story with real level words, translation and a distinct three-way check', () => {
  const stories = content.stories.filter(s => s.id.startsWith('nature-'))
  expect(new Set(stories.map(s => s.level)).size).toBe(6)
  for (const s of stories) {
    const targets = s.words.map(word)
    expect(s.writingPrompt).toBeDefined()
    expect(targets.every(w => w.level === s.level)).toBe(true)
    expect(checkDraft(targets, s.paragraphs.join(' ')).missing).toEqual([])
    expect(s.paragraphsTr?.length).toBe(s.paragraphs.length)
    expect(new Set(s.questions[0]?.options).size).toBe(3)
  }
})
