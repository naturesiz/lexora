import { reviewGrade } from './reviewGrade'
import { DAY_MS } from '../lib/date'
import Dexie from 'dexie'
import { newProfile, newWordState } from './defaults'
import { dateKey } from '../lib/date'
import { beforeEach, describe, expect, it } from 'vitest'
import { __setDb, db, LexoraDB } from './db'
import * as repo from './repo'
import { exportBackup, importBackup, parseBackup } from './backup'
import { content } from '../content'
import { meaningChoice } from '../engine/questions/generate'

let n = 0
beforeEach(async () => {
  __setDb(new LexoraDB(`test-${++n}`))
  await db.open()
})

describe('multi-user isolation', () => {
  it('keeps each profile’s progress separate and deletes only one profile’s data', async () => {
    const a = await repo.createProfile('Ada', '#000')
    const b = await repo.createProfile('Bora', '#111')
    await repo.graduateWord(a.id, 'reluctant', 3)
    await repo.graduateWord(b.id, 'family', 3)
    const q = meaningChoice(content.wordById.get('family')!, { pool: content.words, lang: 'en' })
    await repo.recordAnswer(b.id, q, { correct: true, chosen: q.answer, ms: 2000 }, 'review')

    expect((await repo.getStates(a.id)).map((s) => s.wordId)).toEqual(['reluctant'])
    expect((await repo.getStates(b.id)).map((s) => s.wordId)).toEqual(['family'])

    await repo.deleteProfile(a.id)
    expect(await db.profiles.get(a.id)).toBeUndefined()
    expect(await repo.getStates(a.id)).toHaveLength(0)
    expect(await repo.getStates(b.id)).toHaveLength(1)
    expect(await db.attempts.where('profileId').equals(b.id).count()).toBe(1)
  })
})

describe('reviews', () => {
  it('graduates a word into FSRS and reviews it', async () => {
    const p = await repo.createProfile('Ada', '#000')
    await repo.graduateWord(p.id, 'reluctant', 3)
    const s1 = await repo.getState(p.id, 'reluctant')
    expect(s1.status).toBe('review')
    expect(s1.card!.reps).toBe(1)
    const due = await repo.dueStates(p.id, s1.due + 1)
    expect(due.map((d) => d.wordId)).toContain('reluctant')
    const s2 = await repo.reviewWord(p.id, 'reluctant', 3, 4000)
    expect(s2.card!.reps).toBe(2)
    expect(s2.due).toBeGreaterThan(s1.due)
    const stats = await db.dailyStats.where('profileId').equals(p.id).toArray()
    expect(stats[0]!.reviews).toBe(1)
    expect(stats[0]!.newWords).toBe(1)
  })
  it('custom words get marked examples and join the word pool', async () => {
    const p = await repo.createProfile('Ada', '#000')
    // The bank has this word too; the learner's own card must stay beside it.
    const own = await repo.addCustomWord(p.id, { word: 'serendipity', pos: 'noun', level: 'C1', categories: ['general'], tr: 'mutlu tesadüf', definition: 'a lucky accident', examples: ['Meeting her was pure serendipity.'], synonyms: [], antonyms: [] })
    const words = await repo.allWordsFor(p.id)
    const w = words.find((x) => x.id === own.id)!
    expect(w.examples[0]).toBe('Meeting her was pure {serendipity}.')
  })
})

describe('backup', () => {
  it('round-trips and merges by updatedAt', async () => {
    const p = await repo.createProfile('Ada', '#000')
    await repo.graduateWord(p.id, 'reluctant', 3)
    const file = await exportBackup(p.id)
    const parsed = parseBackup(JSON.stringify(file))
    expect(parsed.ok).toBe(true)

    await repo.deleteProfile(p.id)
    expect(await db.profiles.count()).toBe(0)
    const rep = await importBackup(parsed.ok ? parsed.data : (null as never))
    expect(rep.written).toBeGreaterThan(0)
    expect((await repo.getState(p.id, 'reluctant')).status).toBe('review')

    // Importing the same file again changes nothing
    const again = await importBackup(parsed.ok ? parsed.data : (null as never))
    expect(again.written).toBe(0)
  })
  it('rejects malformed files', () => {
    expect(parseBackup('nope').ok).toBe(false)
    expect(parseBackup('{"app":"other"}').ok).toBe(false)
  })
})

it('opens a v1 profile, reads old backups and persists profile-specific Nature tests', async () => {
  const old = new Dexie('study-mode')
  old.version(1).stores({ profiles: 'id, updatedAt',
    wordStates: '[profileId+wordId], profileId, [profileId+due], [profileId+status], updatedAt' })
  const p = newProfile('old', 'Ada', '#123')
  delete p.settings.learningMode
  await old.table('profiles').add(p)
  const prior = { ...newWordState(p.id, 'garden'), favorite: true }
  await old.table('wordStates').add(prior)
  old.close()
  __setDb(new LexoraDB('study-mode'))
  await db.open()
  expect((await db.profiles.get(p.id))?.settings.learningMode).toBe('adaptive')
  expect(await repo.getState(p.id, 'garden')).toEqual(prior)
  const legacy = { ...await exportBackup(), profiles: [p], schemaVersion: 1 }
  expect(parseBackup(JSON.stringify(legacy)).ok).toBe(true)
  const b = await repo.createProfile('Bo', '#456', { learningMode: 'nature' })
  await repo.graduateWord(p.id, 'family', 3)
  await repo.graduateWord(b.id, 'family', 3, true)
  await repo.reviewWord(b.id, 'family', 1, 2000, true)
  expect((await repo.getState(p.id, 'family')).natureDay).toBeUndefined()
  const result = parseBackup(JSON.stringify(await exportBackup(b.id)))
  expect(result.ok && result.data.wordStates[0]).toMatchObject({ natureDay: dateKey(), natureTestDay: dateKey() })
  await db.delete()
})

it('keeps a previous listening level when the placement audio was unavailable', async () => {
  const p = await repo.createProfile('Ada', '#123')
  await repo.updateProfile(p.id, { level: { ...p.level, listening: 'C1' } })
  const skill = { level: 'B1' as const, theta: 3, se: 0.7, answered: 4, correct: 2 }
  await repo.savePlacement(p.id, { overall: 'B1', skills: {
    grammar: skill, vocabulary: skill, reading: skill, listening: { ...skill, answered: 0, correct: 0 },
  } })
  expect((await db.profiles.get(p.id))?.level.listening).toBe('C1')
})

it('indexes v2 history without fabricating timing quality and grades only this profile', async () => {
  const old = new Dexie('pace-upgrade')
  old.version(2).stores({ attempts: 'id, profileId, [profileId+at], [profileId+skill], [profileId+topic], updatedAt' })
  const now = Date.now()
  const p = newProfile('p', 'Mira', '#123')
  const row = { profileId: p.id, id: 'old', itemId: 'family', wordId: 'family', context: 'review', at: now - DAY_MS,
    skill: 'vocabulary', kind: 'meaning-choice', correct: true, ms: 1200, updatedAt: now } as const
  await old.table('attempts').add(row)
  old.close()
  __setDb(new LexoraDB('pace-upgrade'))
  await db.open()
  try {
    await db.profiles.add(p)
    expect(await db.attempts.where('[profileId+wordId+at]').equals([p.id, 'family', row.at]).first()).toEqual(row)
    const q = meaningChoice(content.wordById.get('family')!, { pool: content.words, lang: 'en' })
    const r = { correct: true, chosen: q.answer, ms: 1200, unassisted: true }
    const peers = Array.from({ length: 8 }, (_, i) => ({ ...row, id: String(i), wordId: String(i), ms: 3600, unassisted: true }))
    await db.attempts.bulkAdd(peers)
    expect(await reviewGrade(p.id, q, r, now)).toBe(3)
    await db.attempts.put({ ...row, unassisted: true })
    await db.attempts.add({ ...row, id: 'other', profileId: 'other', correct: false, at: now - 500 })
    expect(await reviewGrade(p.id, q, r, now)).toBe(4)
    await repo.recordAnswer(p.id, q, { ...r, correct: false }, 'review')
    expect(await reviewGrade(p.id, q, r, Date.now())).toBe(3)
    const backup = await exportBackup(p.id)
    const parsed = parseBackup(JSON.stringify(backup))
    expect(parsed.ok && parsed.data.attempts.find(a => a.id === q.uid)?.unassisted).toBe(true)
    expect(parseBackup(JSON.stringify({ ...backup, schemaVersion: 2, attempts: [row] })).ok).toBe(true)
  } finally { await db.delete() }
})

it('preserves v3 history and round trips only explicitly tagged Nature quick reviews', async () => {
  const old = new Dexie('nature-v4')
  old.version(3).stores({ attempts: 'id, profileId, [profileId+at], [profileId+skill], [profileId+topic], updatedAt, [profileId+kind+at], [profileId+wordId+at]' })
  const prior = { id: 'prior', profileId: 'p', wordId: 'family', itemId: 'family', kind: 'recall-typed',
    context: 'review', skill: 'vocabulary', correct: true, unassisted: true, at: 100, updatedAt: 100, ms: 3000 }
  await old.table('attempts').add(prior)
  old.close()
  __setDb(new LexoraDB('nature-v4'))
  await db.open()
  try {
    expect(await db.attempts.get({ id: 'prior', profileId: 'p' })).toEqual(prior)
    await db.profiles.add(newProfile('p', 'Mira', '#123'))
    const backup = await exportBackup('p')
    expect(parseBackup(JSON.stringify({ ...backup, schemaVersion: 3 })).ok).toBe(true)
    const q = meaningChoice(content.wordById.get('family')!, { pool: content.words, lang: 'en' })
    const answer = { chosen: q.answer, ms: 1200, correct: true, unassisted: true }
    await repo.recordAnswer('p', q, answer, 'review', undefined, '2026-01-01')
    await repo.recordAnswer('p', { ...q, uid: 'regular' }, answer, 'review')
    const saved = await exportBackup('p')
    expect(saved.schemaVersion).toBe(7)
    const parsed = parseBackup(JSON.stringify(saved))
    if (!parsed.ok) throw new Error(parsed.error)
    const tagged = parsed.data.attempts.filter(a => a.natureReview)
    expect(tagged).toHaveLength(1)
    expect(tagged[0]?.natureReview).toEqual({ learned: '2026-01-01', reviewed: dateKey(tagged[0]!.at), hintUsed: false })
    expect(parseBackup(JSON.stringify({ ...saved, attempts: [{ ...prior, natureReview: {
      learned: 'invalid', reviewed: '2026-01-02', hintUsed: false } }] })).ok).toBe(false)
  } finally { await db.delete() }
})
