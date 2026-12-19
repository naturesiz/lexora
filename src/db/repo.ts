import type { Cefr, Word } from '../content/schema'
import { db } from './db'
import { NO_DUE, newProfile, newWordState } from './defaults'
import type {
  Attempt, CustomWord, DailyStat, PlacementResult, Profile, ProfileSettings, QuestionKind, ReviewLogEntry, Skill, WordState,
} from './types'
import { uid } from '../lib/id'
import { dateKey } from '../lib/date'
import { updateDna } from '../engine/dna'
import { newCard, retrievability, review as fsrsReview, type ReviewRating } from '../engine/fsrs'
import type { AnswerResult, Question } from '../engine/questions/types'

/* ------------------------------------------------------------------ profiles */

export async function createProfile(name: string, color: string, settings?: Partial<ProfileSettings>): Promise<Profile> {
  const p = newProfile(uid(), name, color, settings)
  await db.profiles.add(p)
  return p
}

export async function updateProfile(id: string, patch: Partial<Omit<Profile, 'id' | 'settings'>> & { settings?: Partial<ProfileSettings> }) {
  const p = await db.profiles.get(id)
  if (!p) throw new Error('Profile not found')
  const next: Profile = { ...p, ...patch, settings: { ...p.settings, ...(patch.settings ?? {}) }, updatedAt: Date.now() }
  await db.profiles.put(next)
  return next
}

/** Deletes a profile and ALL of its data. Other profiles are untouched. */
export async function deleteProfile(id: string) {
  await db.transaction('rw', [db.profiles, db.wordStates, db.attempts, db.reviewLogs, db.dailyStats, db.placements, db.customWords], async () => {
    await clearProfileData(id)
    await db.profiles.delete(id)
  })
}

/** Removes learning data but keeps the profile and settings. */
export async function clearProfileData(id: string) {
  await Promise.all([
    db.wordStates.where('profileId').equals(id).delete(),
    db.attempts.where('profileId').equals(id).delete(),
    db.reviewLogs.where('profileId').equals(id).delete(),
    db.dailyStats.where('profileId').equals(id).delete(),
    db.placements.where('profileId').equals(id).delete(),
    db.customWords.where('profileId').equals(id).delete(),
  ])
}

/* ------------------------------------------------------------------ words */

/** Ensure a custom example marks the target word; if not, mark its first occurrence. */
export function markExample(example: string, word: string): string {
  if (/\{[^}]+\}/.test(example)) return example
  const re = new RegExp(`\\b(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\w*)`, 'i')
  return re.test(example) ? example.replace(re, '{$1}') : `${example} {${word}}`
}

export function customToWord(c: CustomWord): Word {
  const pos = (['noun', 'verb', 'adjective', 'adverb', 'phrase'] as const).find((p) => p === c.pos) ?? 'other'
  return {
    id: c.id, word: c.word, pos, level: c.level, categories: c.categories.length ? c.categories : ['general'],
    ipa: c.ipa, tr: c.tr, definition: c.definition || c.tr,
    examples: (c.examples.length ? c.examples : [`{${c.word}}`]).map((e) => markExample(e, c.word)),
    synonyms: c.synonyms, antonyms: c.antonyms, family: [], collocations: [],
  }
}

export async function allWordsFor(profileId: string): Promise<Word[]> {
  const [{ content }, custom] = await Promise.all([
    import('../content/study'),
    db.customWords.where('profileId').equals(profileId).toArray(),
  ])
  return [...content.words, ...custom.map(customToWord)]
}

type WordInput = Omit<CustomWord, 'id' | 'profileId' | 'createdAt' | 'updatedAt'>

function makeCustomWord(profileId: string, w: WordInput): CustomWord {
  const now = Date.now()
  return { ...w, id: `u-${uid()}`, profileId, createdAt: now, updatedAt: now }
}

export async function addCustomWord(profileId: string, w: WordInput) {
  const cw = makeCustomWord(profileId, w)
  await db.customWords.add(cw)
  return cw
}

export async function addCustomWords(profileId: string, words: WordInput[]) {
  await db.transaction('rw', db.profiles, db.customWords, async () => {
    if (!await db.profiles.get(profileId)) throw new Error('Profile not found')
    // Let bulk errors escape the transaction so successful inserts roll back too.
    await db.customWords.bulkAdd(words.map(w => makeCustomWord(profileId, w)))
  })
}

export async function deleteCustomWord(profileId: string, id: string) {
  await db.transaction('rw', db.customWords, db.wordStates, async () => {
    const cw = await db.customWords.get(id)
    if (!cw || cw.profileId !== profileId) return
    await db.customWords.delete(id)
    await db.wordStates.delete([profileId, id])
  })
}

/* ------------------------------------------------------------------ word states */

export async function getStates(profileId: string): Promise<WordState[]> {
  return db.wordStates.where('profileId').equals(profileId).toArray()
}

export async function getState(profileId: string, wordId: string): Promise<WordState> {
  return (await db.wordStates.get([profileId, wordId])) ?? newWordState(profileId, wordId)
}

export async function toggleFavorite(profileId: string, wordId: string) {
  const s = await getState(profileId, wordId)
  await db.wordStates.put({ ...s, favorite: !s.favorite, updatedAt: Date.now() })
}

export async function setSuspended(profileId: string, wordId: string, suspended: boolean) {
  const s = await getState(profileId, wordId)
  const status = suspended ? 'suspended' : s.card ? 'review' : 'new'
  await db.wordStates.put({ ...s, status, updatedAt: Date.now() })
}

export async function dueStates(profileId: string, until = Date.now()): Promise<WordState[]> {
  return db.wordStates
    .where('[profileId+due]').between([profileId, 0], [profileId, until], true, true)
    .filter((s) => s.status === 'review' || s.status === 'learning')
    .toArray()
}

/* ------------------------------------------------------------------ answers & reviews */

async function bumpDaily(profileId: string, patch: Partial<Pick<DailyStat, 'activeMs' | 'reviews' | 'newWords' | 'answered' | 'correct'>>, at = Date.now()) {
  const key: [string, string] = [profileId, dateKey(at)]
  const cur = (await db.dailyStats.get(key)) ?? { profileId, date: key[1], activeMs: 0, reviews: 0, newWords: 0, answered: 0, correct: 0, updatedAt: at }
  await db.dailyStats.put({
    ...cur,
    activeMs: cur.activeMs + (patch.activeMs ?? 0),
    reviews: cur.reviews + (patch.reviews ?? 0),
    newWords: cur.newWords + (patch.newWords ?? 0),
    answered: cur.answered + (patch.answered ?? 0),
    correct: cur.correct + (patch.correct ?? 0),
    updatedAt: at,
  })
}

const MAX_ACTIVE_MS = 60_000

/** Record one answered question: attempt log, Word DNA, daily stats. */
export async function recordAnswer(profileId: string, q: Question, r: AnswerResult, context: Attempt['context']): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.attempts, db.wordStates, db.dailyStats, async () => {
    const attempt: Attempt = {
      id: uid(), profileId, at: now, kind: q.kind, skill: q.skill, itemId: q.itemId, wordId: q.wordId, topic: q.topic,
      level: q.level, correct: r.correct, ms: Math.round(r.ms), context, updatedAt: now,
      chosen: r.correct ? undefined : r.chosen.slice(0, 120), expected: r.correct ? undefined : q.answer.slice(0, 120),
    }
    await db.attempts.add(attempt)
    if (q.wordId && context !== 'placement') {
      const s = await getState(profileId, q.wordId)
      await db.wordStates.put({ ...s, dna: updateDna(s.dna, q.kind as QuestionKind, r.correct, now), updatedAt: now })
    }
    await bumpDaily(profileId, { answered: 1, correct: r.correct ? 1 : 0, activeMs: Math.min(r.ms, MAX_ACTIVE_MS) }, now)
  })
}

/** A new word finished the learning loop → enters FSRS with a first rating. */
export async function graduateWord(profileId: string, wordId: string, rating: ReviewRating) {
  const now = Date.now()
  await db.transaction('rw', db.wordStates, db.reviewLogs, db.dailyStats, async () => {
    const s = await getState(profileId, wordId)
    if (s.card && s.card.reps > 0) return // already graduated
    const card = fsrsReview(newCard(now), rating, now)
    await db.wordStates.put({ ...s, status: 'review', stage: 7, card, due: card.due, introducedAt: s.introducedAt ?? now, updatedAt: now })
    await db.reviewLogs.add({ id: uid(), profileId, wordId, at: now, rating, ms: 0, stateBefore: 0, retrievability: null, updatedAt: now })
    await bumpDaily(profileId, { newWords: 1 }, now)
  })
}

export async function markIntroduced(profileId: string, wordId: string, stage: number) {
  const s = await getState(profileId, wordId)
  const now = Date.now()
  await db.wordStates.put({ ...s, status: s.card ? s.status : 'learning', stage, introducedAt: s.introducedAt ?? now, updatedAt: now })
}

/** Spaced review of a graduated word. */
export async function reviewWord(profileId: string, wordId: string, rating: ReviewRating, ms: number): Promise<WordState> {
  const now = Date.now()
  return db.transaction('rw', db.wordStates, db.reviewLogs, db.dailyStats, async () => {
    const s = await getState(profileId, wordId)
    const before = s.card ?? newCard(now)
    const card = fsrsReview(before, rating, now)
    const next: WordState = { ...s, status: 'review', card, due: card.due, introducedAt: s.introducedAt ?? now, updatedAt: now }
    if (!s.card) next.stage = 7
    await db.wordStates.put(next)
    const entry: ReviewLogEntry = { id: uid(), profileId, wordId, at: now, rating, ms: Math.round(ms), stateBefore: before.state, retrievability: retrievability(before, now), updatedAt: now }
    await db.reviewLogs.add(entry)
    await bumpDaily(profileId, { reviews: 1, activeMs: Math.min(ms, MAX_ACTIVE_MS) }, now)
    return next
  })
}

/* ------------------------------------------------------------------ placement */

export async function savePlacement(profileId: string, result: Omit<PlacementResult, 'id' | 'profileId' | 'at' | 'updatedAt'>) {
  const now = Date.now()
  const rec: PlacementResult = { ...result, id: uid(), profileId, at: now, updatedAt: now }
  await db.transaction('rw', db.placements, db.profiles, async () => {
    await db.placements.add(rec)
    const levels: Record<Skill, Cefr> = {
      vocabulary: result.skills.vocabulary.level, grammar: result.skills.grammar.level,
      reading: result.skills.reading.level, listening: result.skills.listening.level,
    }
    await updateProfile(profileId, { level: { overall: result.overall, ...levels }, placementAt: now })
  })
  return rec
}

export { NO_DUE }
