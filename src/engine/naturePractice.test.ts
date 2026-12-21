import { expect, it } from 'vitest'
import { content } from '../content'
import { buildLoopQueue, LAST_STAGE, requeueFailed } from './learningLoop'
import { LINK_STAGE, memoryLink, natureQuestion, NATURE_LAST } from './naturePractice'

const ctx = { pool: content.words, lang: 'tr' as const }
const family = content.words.find(w => w.id === 'family')!

it('interleaves Nature, protects the final round and resumes after a mode change', () => {
  const ids = ['a', 'b', 'c']
  const queue = buildLoopQueue(ids, {}, NATURE_LAST)
  expect(queue).toHaveLength(27)
  expect(queue.slice(-6).map(s => s.wordId)).toEqual([...ids, ...ids])
  const retry = requeueFailed(queue.slice(-5), queue.at(-6)!)
  expect(retry.filter(s => s.wordId === 'a').map(s => s.stage)).toEqual([LINK_STAGE, NATURE_LAST])
  expect(buildLoopQueue(['a'], { a: LINK_STAGE })).toEqual([{ wordId: 'a', stage: 0, recap: true }, { wordId: 'a', stage: LAST_STAGE }])
  expect(buildLoopQueue(['a'], { a: LINK_STAGE }, NATURE_LAST).map(s => s.stage)).toEqual([0, 7, 8])
})

it('selects a real phrase, never a partial match, with a definition fallback', () => {
  expect(natureQuestion(family, LINK_STAGE, ctx)).toMatchObject({ prompt: 'big _____', answer: 'family' })
  const other = { ...family, collocations: ['multifamily housing', 'family family'] }
  expect(natureQuestion(other, LINK_STAGE, ctx)?.prompt).toBe(other.definition)
})

it('uses the demonstrated sentence for action reconstruction and removes support for recall', () => {
  const kinds = new Set<string>()
  for (const word of content.words) {
    const link = memoryLink(word)
    kinds.add(link.kind)
    const practice = natureQuestion(word, LINK_STAGE, ctx)!
    if (link.kind === 'action') expect(practice.answer).toBe(link.text)
    const final = natureQuestion(word, NATURE_LAST, ctx)!
    expect(final).toMatchObject({ prompt: word.tr, answer: word.word, format: 'typed', exactSpelling: true })
    expect([final.context, final.hint, final.audio, final.options].every(x => x === undefined)).toBe(true)
  }
  expect(kinds).toContain('action')
  expect(kinds).toContain('contrast')
  const quiet = content.words.find(w => w.word === 'quiet')!
  expect(natureQuestion(quiet, LINK_STAGE, ctx)).toMatchObject({ prompt: 'noisy', answer: 'quiet' })
})
