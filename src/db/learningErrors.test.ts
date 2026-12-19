import { expect, it } from 'vitest'
import { __setDb, db, LexoraDB } from './db'
import { learningErrors } from './learningErrors'
import { graduationRating } from '../engine/learningLoop'
import { newWordState } from './defaults'
import type { Attempt } from './types'

it('restores only this learner’s mistakes since each current word was introduced', async () => {
  __setDb(new LexoraDB('learning-errors'))
  await db.open()
  try {
    const states = ['a', 'b'].map((word, i) => ({ ...newWordState('p', word), introducedAt: 10 + i }))
    const answer: Attempt = { id: '1', at: 10, updatedAt: 10, profileId: 'p', kind: 'meaning-choice',
      wordId: 'a', itemId: 'a', skill: 'vocabulary', correct: false, ms: 500, context: 'learn' }
    await db.attempts.bulkAdd([
      answer, { ...answer, id: '2', wordId: 'b' }, { ...answer, id: '3', profileId: 'other' },
      { ...answer, id: '4', correct: true }, { ...answer, id: '5', context: 'practice' },
      { ...answer, id: '6', wordId: 'b', at: 11 }, { ...answer, id: '7', wordId: 'b', at: 12 },
    ])
    const errors = await learningErrors('p', states)
    expect(errors).toEqual({ a: 1, b: 2 })
    expect(graduationRating(errors.a!)).toBe(2)
    expect(graduationRating(errors.b!)).toBe(1)
  } finally {
    await db.delete()
  }
})
