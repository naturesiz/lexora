import type { Cefr, Word } from '../content/schema'
import { db } from './db'
import { NO_DUE, newProfile, newWordState } from './defaults'
import type {
  Attempt, CustomWord, DailyStat, PlacementResult, Profile, ProfileSettings, QuestionKind, ReviewLogEntry, Skill, WordState,
} from './types'
import { uid } from '../lib/id'
import { dateKey } from '../lib/date'
import { reviewGrade } from './reviewGrade'
import { relearnAfter } from '../engine/relearn'
import { finishDay, weekAfter, weekIds } from '../engine/week'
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
  // Read and write together so a second tab cannot overwrite a change it never saw.
  return db.transaction('rw', db.profiles, async () => {
    const p = await db.profiles.get(id)
    if (!p) throw new Error('Profile not found')
    const next: Profile = { ...p, ...patch, settings: { ...p.settings, ...(patch.settings ?? {}) }, updatedAt: Date.now() }
    await db.profiles.put(next)
    return next
  })
}

/** Deletes a profile and ALL of its data. Other profiles are untouched. */
export async function deleteProfile(id: string) {
  await db.transaction('rw', [db.profiles, db.wordStates, db.attempts, db.reviewLogs, db.dailyStats, db.placements, db.customWords, db.meta], async () => {
    await removeLearningRows(id)
    await db.meta.bulkDelete(['backup:' + id, 'progress:' + id])
    await db.profiles.delete(id)
  })
}

// Personal dictionary entries belong to the profile and survive either reset.
export async function clearProfileData(id: string, scope: 'learning' | 'placement' = 'learning') {
  await db.transaction('rw', [db.profiles, db.wordStates, db.attempts, db.reviewLogs, db.dailyStats, db.placements], async () => {
    const placement = scope === 'placement'
    await db.attempts.where('profileId').equals(id).filter(a => (a.context === 'placement') === placement).delete()
    if (placement) {
      await db.placements.where('profileId').equals(id).delete()
      await updateProfile(id, {
        placementAt: null,
        level: { overall: null, vocabulary: null, grammar: null, reading: null, listening: null },
      })
    } else {
      await db.wordStates.where('profileId').equals(id).delete()
      await db.reviewLogs.where('profileId').equals(id).delete()
      await db.dailyStats.where('profileId').equals(id).delete()
      await updateProfile(id, {})
    }
  })
}

async function removeLearningRows(id: string) {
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

/** Study only whole targets in context. Never alter the stored personal example. */
export function markExample(example: string, word: string): string | null {
  const stem = word.trim().toLowerCase()
  if (!stem || stem.length > 60 || /[{}]/.test(stem)) return null
  const forms = [stem, stem + 's', stem + 'ed', stem + 'ing']
  if (/(s|x|z|ch|sh)$/.test(stem)) forms.push(stem + 'es')
  if (/e$/.test(stem)) forms.push(stem + 'd', stem.slice(0, -1) + 'ing')
  if (/[^aeiou]y$/.test(stem)) forms.push(stem.slice(0, -1) + 'ies', stem.slice(0, -1) + 'ied')
  const alternatives = forms.map(f => f.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('|')
  const target = new RegExp('(^|[^\\p{L}\\p{N}_])(' + alternatives + ')(?![\\p{L}\\p{N}_])', 'iu')
  const marked = /[{}]/.test(example) ? example : example.replace(target, '$1{$2}')
  const parts = /^([^{}]*)\{([^{}]+)\}([^{}]*)$/.exec(marked)
  if (!parts || !forms.includes(parts[2]!.toLowerCase())) return null
  const before = parts[1]!, after = parts[3]!
  if (/[\p{L}\p{N}_]$/u.test(before) || /^[\p{L}\p{N}_]/u.test(after)) return null
  return /\p{L}/u.test(before + after) ? marked : null
}

export function customToWord(c: CustomWord, authored?: Word): Word {
  const pos = (['noun', 'verb', 'adjective', 'adverb', 'phrase'] as const).find((p) => p === c.pos) ?? 'other'
  return {
    id: c.id, word: c.word, pos, level: c.level, categories: c.categories.length ? c.categories : ['general'],
    ipa: c.ipa, tr: c.tr, definition: c.definition || c.tr,
    examples: c.examples.flatMap(e => {
      if (authored?.word.toLowerCase() === c.word.toLowerCase() && authored.examples.includes(e)) return e
      return markExample(e, c.word) ?? []
    }),
    synonyms: c.synonyms, antonyms: c.antonyms, family: [], collocations: [],
  }
}

export async function allWordsFor(profileId: string): Promise<Word[]> {
  const [{ content }, custom] = await Promise.all([
    import('../content/study'),
    db.customWords.where('profileId').equals(profileId).toArray(),
  ])
  if (!custom.length) return [...content.words]
  const authored = new Map(content.words.map(w => [w.word.toLowerCase(), w]))
  return [...content.words, ...custom.map(c => customToWord(c, authored.get(c.word.toLowerCase())))]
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

/** Read and write one word state in a single transaction, so parallel changes cannot erase each other. */
async function patchState(profileId: string, wordId: string, change: (s: WordState) => Partial<WordState>) {
  await db.transaction('rw', db.wordStates, async () => {
    const s = await getState(profileId, wordId)
    await db.wordStates.put({ ...s, ...change(s), updatedAt: Date.now() })
  })
}

export async function toggleFavorite(profileId: string, wordId: string) {
  await patchState(profileId, wordId, s => ({ favorite: !s.favorite }))
}

export async function setSuspended(profileId: string, wordId: string, suspended: boolean) {
  await patchState(profileId, wordId, s => ({
    status: suspended ? 'suspended' : s.card ? 'review' : s.introducedAt != null ? 'learning' : 'new',
  }))
}

export const isDue = (s: WordState, now: number) => (s.status === 'review' || s.status === 'learning') && s.due >= 0 && s.due <= now

export async function dueStates(profileId: string, until = Date.now()): Promise<WordState[]> {
  const rows = await db.wordStates.where('[profileId+due]').between([profileId, 0], [profileId, until], true, true).toArray()
  return rows.filter(s => isDue(s, until))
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
export async function recordAnswer(
  profileId: string, q: Question, r: AnswerResult, context: Attempt['context'],
  saveProgress?: () => Promise<unknown>, natureDay?: string,
): Promise<void> {
  const now = Date.now()
  await db.transaction('rw', db.attempts, db.wordStates, db.dailyStats, db.reviewLogs, async () => {
    // One generated question instance is one attempt. A fresh retry question has its own uid.
    if (await db.attempts.get({ id: q.uid, profileId })) return
    const attempt: Attempt = {
      id: q.uid, profileId, at: now, kind: q.kind, skill: q.skill, itemId: q.itemId, wordId: q.wordId, topic: q.topic,
      level: q.level, correct: r.correct, ms: Math.round(r.ms), unassisted: r.unassisted, context, updatedAt: now,
      chosen: r.correct ? undefined : r.chosen.slice(0, 120), expected: r.correct ? undefined : q.answer.slice(0, 120),
    }
    if (natureDay && context === 'review' && q.wordId) {
      attempt.natureReview = { learned: natureDay, reviewed: dateKey(now), hintUsed: r.hintUsed === true }
    }
    await db.attempts.add(attempt)
    // Nested Dexie transactions share this write. A failed stage or rating also rolls back the answer.
    await saveProgress?.()
    if (q.wordId && context !== 'placement') {
      const s = await getState(profileId, q.wordId)
      await db.wordStates.put({ ...s, dna: updateDna(s.dna, q.kind as QuestionKind, r.correct, now), updatedAt: now })
    }
    // Quiz and Radar reviews also call reviewWord with the entire interval
    // from showing the card until Continue. Keep the response latency on the attempt only.
    const activeMs = context === 'review' ? 0 : Math.min(r.ms, MAX_ACTIVE_MS)
    await bumpDaily(profileId, { answered: 1, correct: r.correct ? 1 : 0, activeMs }, now)
  })
}

/** A new word finished the learning loop → enters FSRS with a first rating. */
export async function graduateWord(profileId: string, wordId: string, rating: ReviewRating, nature = false) {
  const now = Date.now()
  await db.transaction('rw', db.wordStates, db.reviewLogs, db.dailyStats, async () => {
    const s = await getState(profileId, wordId)
    if (s.card && s.card.reps > 0) return // already graduated
    const card = fsrsReview(newCard(now), rating, now)
    await db.wordStates.put({ ...s, ...(nature ? { natureDay: dateKey(now) } : {}), status: 'review', stage: 7, card, due: card.due, introducedAt: s.introducedAt ?? now, updatedAt: now })
    await db.reviewLogs.add({ id: uid(), profileId, wordId, at: now, rating, ms: 0, stateBefore: 0, retrievability: null, updatedAt: now })
    await bumpDaily(profileId, { newWords: 1 }, now)
  })
}

export async function markIntroduced(profileId: string, wordId: string, stage: number, technique?: WordState['technique']) {
  await patchState(profileId, wordId, s => ({
    status: s.card ? s.status : 'learning', stage, introducedAt: s.introducedAt ?? Date.now(),
    // Only the first lesson decides the technique.
    ...(s.introducedAt == null && technique ? { technique } : {}),
  }))
}

/** Spaced review of a graduated word. */
export async function reviewWord(profileId: string, wordId: string, rating: ReviewRating, ms: number, nature = false, unaided = false): Promise<WordState> {
  const now = Date.now()
  return db.transaction('rw', db.wordStates, db.reviewLogs, db.dailyStats, async () => {
    const s = await getState(profileId, wordId)
    const before = s.card ?? newCard(now)
    const card = fsrsReview(before, rating, now)
    const next: WordState = { ...s, status: 'review', card, due: card.due, introducedAt: s.introducedAt ?? now, updatedAt: now }
    if (nature && s.natureDay) {
      next.natureTestDay = dateKey(now)
      // A help or a mistake starts the count again. Reviewing twice in a day counts once.
      next.natureStreak = !unaided ? 0 : (s.natureStreak ?? 0) + (s.natureTestDay === next.natureTestDay ? 0 : 1)
    }
    if (!s.card) next.stage = 7
    await db.wordStates.put(next)
    const entry: ReviewLogEntry = { id: uid(), profileId, wordId, at: now, rating, ms: Math.round(ms), stateBefore: before.state, retrievability: retrievability(before, now), updatedAt: now }
    await db.reviewLogs.add(entry)
    await bumpDaily(profileId, { reviews: 1, activeMs: Math.min(ms, MAX_ACTIVE_MS) }, now)
    return next
  })
}

/* ------------------------------------------------------------------ lasting tab */

export async function startRelearn(profileId: string, wordId: string, cue: string) {
  const text = cue.trim()
  await patchState(profileId, wordId, s => ({ relearn: { sessions: [], ...s.relearn, cue: text || undefined } }))
}

/** Leaves the review schedule and answers of the word untouched. */
export async function stopRelearn(profileId: string, wordId: string) {
  await patchState(profileId, wordId, () => ({ relearn: undefined }))
}

/**
 * One answer in the Lasting tab. A new word enters FSRS with its first success.
 * On later days the first answer counts as a review; retries follow the shown answer and never do.
 */
export async function answerRelearn(profileId: string, q: Question, r: AnswerResult) {
  const wordId = q.wordId!
  const today = dateKey()
  const before = await getState(profileId, wordId)
  const relearn = before.relearn ?? { sessions: [] }
  const recalled = r.correct && !r.hintUsed
  const missed = relearn.missed === today
  const context = !before.card ? 'learn' : missed || !relearn.sessions.length ? 'practice' : 'review'
  const rating = context === 'review' ? await reviewGrade(profileId, q, r) : null
  await recordAnswer(profileId, q, r, context, async () => {
    await patchState(profileId, wordId, () => ({ relearn: relearnAfter(relearn, recalled, today) }))
    if (rating) await reviewWord(profileId, wordId, rating, r.ms)
    else if (context === 'learn' && recalled) await graduateWord(profileId, wordId, missed ? 2 : 3)
  })
}

/* ------------------------------------------------------------------ seven-day sets */

async function patchWeek(profileId: string, group: string, change: (s: WordState) => WordState['week']) {
  await db.transaction('rw', db.wordStates, async () => {
    for (const id of weekIds(group)) await patchState(profileId, id, s => ({ week: change(s) }))
  })
}

export const startWeek = (profileId: string, group: string) => patchWeek(profileId, group, () => ({ group, days: [] }))

/** Leaves the review schedule and answers of the words untouched. */
export const stopWeek = (profileId: string, group: string) =>
  patchWeek(profileId, group, s => s.week?.group === group ? undefined : s.week)

/** `day` is the date the session started, so a session past midnight still counts as one day. */
export const finishWeekDay = (profileId: string, group: string, day = dateKey()) =>
  patchWeek(profileId, group, s => s.week?.group === group ? finishDay(s.week, day) : s.week)

/**
 * One answer of a seven-day set. Only writing from memory counts for FSRS, and only its first answer of a later day.
 * Everything after it, on the first day also the teaching card, has already shown the word.
 */
export async function answerWeek(profileId: string, q: Question, r: AnswerResult, writing: boolean, today = dateKey()) {
  const wordId = q.wordId
  if (!wordId) return recordAnswer(profileId, q, r, 'practice')
  const { card, week } = await getState(profileId, wordId)
  const recalled = r.correct && !r.hintUsed
  const again = !week?.days.length || week.missed === today || week.wrote === today
  const context = !card ? 'learn' : writing && !again ? 'review' : 'practice'
  const rating = context === 'review' ? await reviewGrade(profileId, q, r) : null
  await recordAnswer(profileId, q, r, context, async () => {
    if (!writing || !week) return
    await patchState(profileId, wordId, () => ({ week: weekAfter(week, recalled, today) }))
    if (rating) await reviewWord(profileId, wordId, rating, r.ms)
    else if (context === 'learn' && recalled) await graduateWord(profileId, wordId, week.missed === today ? 2 : 3)
  })
}

/* ------------------------------------------------------------------ placement */

export async function savePlacement(profileId: string, result: Omit<PlacementResult, 'id' | 'profileId' | 'at' | 'updatedAt'>) {
  const now = Date.now()
  const rec: PlacementResult = { ...result, id: uid(), profileId, at: now, updatedAt: now }
  await db.transaction('rw', db.placements, db.profiles, async () => {
    await db.placements.add(rec)
    const levels: Record<Skill, Cefr | null> = {
      vocabulary: result.skills.vocabulary.level, grammar: result.skills.grammar.level,
      reading: result.skills.reading.level,
      listening: result.skills.listening.answered ? result.skills.listening.level : (await db.profiles.get(profileId))?.level.listening ?? null,
    }
    await updateProfile(profileId, { level: { overall: result.overall, ...levels }, placementAt: now })
  })
  return rec
}

export { NO_DUE }
