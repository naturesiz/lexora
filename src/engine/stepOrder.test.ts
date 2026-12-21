import { expect, it } from 'vitest'
import { buildLoopQueue, LAST_STAGE, requeueFailed } from './learningLoop'

it.each([1, 2, 6])('preserves all prerequisites after repeated errors with %i words', size => {
  const ids = Array.from({ length: size }, (_, i) => 'w' + i)
  const original = buildLoopQueue(ids)
  for (let stage = 1; stage <= LAST_STAGE; stage++) {
    const failed = original.find(s => s.stage === stage && s.wordId === 'w0')!
    let pending = original.slice(original.indexOf(failed) + 1)
    for (let attempt = 1; attempt <= 2; attempt++) {
      const queue = requeueFailed(pending, { ...failed, attempt: attempt - 1 })
      const first = queue.findIndex(s => s.wordId === 'w0')
      expect(queue[first]).toEqual({ ...failed, attempt })
      expect(queue.filter(s => s.wordId === 'w0').map(s => s.stage))
        .toEqual(Array.from({ length: LAST_STAGE - stage + 1 }, (_, i) => i + stage))
      expect(queue.filter(s => s.wordId !== 'w0')).toEqual(pending.filter(s => s.wordId !== 'w0'))
      pending = queue.slice(first + 1)
    }
  }
})

it('shows each card once before questions without losing a saved spelling checkpoint', () => {
  const steps = buildLoopQueue(['old', 'new'], { old: 4 })
  expect(steps.slice(0, 2)).toEqual([{ wordId: 'old', stage: 0, recap: true }, { wordId: 'new', stage: 0 }])
  expect(steps.filter(s => s.wordId === 'old').map(s => s.stage)).toEqual([0, 4, 5, 6])
})
