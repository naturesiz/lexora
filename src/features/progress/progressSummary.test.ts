import { afterEach, beforeEach, expect, it } from 'vitest'
import { __setDb, db, LexoraDB } from '../../db/db'
import { newWordState } from '../../db/defaults'
import type { Attempt } from '../../db/types'
import { newCard } from '../../engine/fsrs'
import { mulberry32 } from '../../engine/random'
import { DAY_MS, dateKey, startOfDay } from '../../lib/date'
import { loadProgress, saveSummary } from './loadProgress'

const now = new Date(2026, 5, 10, 15).getTime()
const words = ['reluctant', 'thorough', 'family', 'cheap', 'journey']

/** Two hundred days of mixed answers. */
function history(): Attempt[] {
  const rng = mulberry32(11)
  return Array.from({ length: 2000 }, (_, i) => {
    const at = now - Math.floor(rng() * 200 * DAY_MS)
    const review = rng() < 0.5
    const learned = dateKey(at - Math.floor(rng() * 9) * DAY_MS)
    return {
      id: 'a' + i, profileId: 'p', at, updatedAt: at, ms: 2000, itemId: 'x', wordId: words[Math.floor(rng() * 5)]!,
      kind: review ? 'recall-typed' : 'grammar', skill: review ? 'vocabulary' : 'grammar', topic: review ? undefined : 't' + Math.floor(rng() * 4),
      context: review ? 'review' : rng() < 0.1 ? 'placement' : 'practice', correct: rng() < 0.6, unassisted: rng() < 0.7,
      ...(review && rng() < 0.5 ? { natureReview: { learned, reviewed: dateKey(at), hintUsed: rng() < 0.2 } } : {}),
    }
  })
}

const visible = async (at = now) => {
  const { unsaved: _, ...data } = await loadProgress('p', at)
  return { ...data, missedWords: data.missedWords.toSorted((a, b) => a.wordId.localeCompare(b.wordId)),
    missedTopics: data.missedTopics.map(x => ({ ...x, score: x.score.toFixed(6) })) }
}

beforeEach(async () => {
  __setDb(new LexoraDB('progress-summary'))
  await db.open()
  await db.attempts.bulkAdd(history())
  await db.wordStates.bulkAdd([['reluctant', 'plan-1'], ['thorough', 'standard']].map(([id, technique]) => ({
    ...newWordState('p', id!), card: newCard(0), introducedAt: startOfDay(now) - 190 * DAY_MS, technique: technique as 'plan-1' })))
})
afterEach(async () => { await db.delete() })

it('shows the same numbers from stored totals as from every answer', async () => {
  const full = await visible()
  const { unsaved } = await loadProgress('p', now)
  expect(unsaved!.n).toBeGreaterThan(1000)
  expect(unsaved!.kept.length).toBeLessThan(unsaved!.n)
  await saveSummary('p', unsaved!)
  expect((await loadProgress('p', now)).unsaved).toBeUndefined()
  expect(await visible()).toEqual(full)
  // Something was compared.
  expect(full.trial.plan.windows.some(w => w.tested > 0)).toBe(true)
  expect(full.nature.day1.typed).toBeGreaterThan(0)
  expect(full.missedTopics.length).toBeGreaterThan(0)
})

it('extends old totals weekly and still matches', async () => {
  await saveSummary('p', (await loadProgress('p', now - 20 * DAY_MS)).unsaved!)
  const extended = await loadProgress('p', now)
  expect(extended.unsaved).toBeDefined()
  const result = await visible()
  await db.meta.clear()
  expect(result).toEqual(await visible())
})

it('counts again after a reset or a restore changed the old answers', async () => {
  await saveSummary('p', (await loadProgress('p', now)).unsaved!)
  const old = await db.attempts.where('[profileId+at]').between(['p', 0], ['p', now - 100 * DAY_MS]).primaryKeys()
  await db.attempts.bulkDelete(old)
  const after = await visible()
  expect((await loadProgress('p', now)).unsaved).toBeDefined()
  await db.meta.clear()
  expect(after).toEqual(await visible())
})
