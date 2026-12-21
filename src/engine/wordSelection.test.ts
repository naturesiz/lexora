import { expect, it } from 'vitest'
import { newWordState } from '../db/defaults'
import { buildLoopQueue } from './learningLoop'
import { resumeWords } from './wordSelection'

const started = (wordId: string, stage: number) =>
  ({ ...newWordState('p', wordId), status: 'learning' as const, stage, introducedAt: 1 })

it('keeps the saved stage of an opened word when another unfinished word would fill the session', () => {
  const states = [started('a', 2), started('b', 5)]
  const known = new Set(['a', 'b'])
  const resume = resumeWords(states, known, 1, 'b')
  expect(resume.map(s => s.wordId)).toEqual(['b'])
  const queue = buildLoopQueue(['b'], Object.fromEntries(resume.map(s => [s.wordId, s.stage])))
  expect(queue[0]).toEqual({ wordId: 'b', stage: 0, recap: true })
  expect(queue[1]!.stage).toBe(5)
  expect(resumeWords(states, known, 2).map(s => s.wordId)).toEqual(['a', 'b'])
  expect(resumeWords([{ ...started('b', 5), status: 'suspended' }], known, 1, 'b')).toEqual([])
  expect(resumeWords(states, new Set(['a']), 2, 'b').map(s => s.wordId)).toEqual(['a'])
})
