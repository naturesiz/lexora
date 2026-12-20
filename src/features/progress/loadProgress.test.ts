import { expect, it } from 'vitest'
import { __setDb, db, LexoraDB } from '../../db/db'
import { DAY_MS, startOfDay } from '../../lib/date'
import { loadProgress } from './loadProgress'

it('bounds chart reads while retaining old accuracy and mistakes for just this profile', async () => {
  __setDb(new LexoraDB('progress-window'))
  await db.open()
  try {
    const now = new Date(2026, 1, 10, 15).getTime()
    const first = startOfDay(now) - 55 * DAY_MS
    const row = { profileId: 'p', wordId: 'a', updatedAt: now, ms: 1000 }
    const review = { ...row, stateBefore: 2, rating: 3, retrievability: null, at: first } as const
    await db.reviewLogs.bulkAdd([{ ...review, id: '1' }, { ...review, id: '2', at: first - 1 },
      { ...review, id: '3', profileId: 'other' }])
    const day = { profileId: 'p', updatedAt: now, activeMs: 0, reviews: 1, answered: 0, correct: 0, newWords: 0 }
    await db.dailyStats.bulkAdd(['2025-08-31', '2025-09-01'].map(date => ({ ...day, date })))
    const a = { ...row, at: 1, context: 'practice', kind: 'meaning-choice', topic: 'test', itemId: 'a', skill: 'vocabulary', correct: false } as const
    await db.attempts.bulkAdd([...Array.from({ length: 10 }, (_, i) => ({ ...a, id: String(i), correct: i < 4 })),
      { ...a, id: 'x', profileId: 'other' }, { ...a, id: 'y', context: 'placement' }])
    const result = await loadProgress('p', now)
    expect(result.logs.map(l => l.id)).toEqual(['1'])
    expect(result.stats.map(s => s.date)).toEqual(['2025-09-01'])
    expect(result.accuracy).toBe(0.4)
    expect(result.skillAcc.vocabulary).toBeNull()
    expect(result.missedWords[0]?.errors).toBe(6)
    expect(result.missedTopics[0]?.errors).toBe(6)
  } finally { await db.delete() }
})
