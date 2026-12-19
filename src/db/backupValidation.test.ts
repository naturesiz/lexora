import { afterEach, beforeEach, expect, it } from 'vitest'
import { __setDb, db, LexoraDB } from './db'
import { exportBackup, importBackup, parseBackup, previewBackup } from './backup'
import * as repo from './repo'
import { meaningChoice } from '../engine/questions/generate'
import { content } from '../content'

beforeEach(async () => {
  __setDb(new LexoraDB('validation'))
  await db.open()
})
afterEach(async () => { await db.delete() })

async function snapshot() {
  const { id } = await repo.createProfile('İpek', '#111')
  const word = content.words[0]!
  await repo.recordAnswer(id, meaningChoice(word, { pool: content.words, lang: 'en' }),
    { correct: true, chosen: word.tr, ms: 250 }, 'learn')
  await repo.graduateWord(id, word.id, 3)
  await repo.reviewWord(id, word.id, 2, 1200)
  await repo.addCustomWord(id, { word: 'note', pos: 'noun', tr: 'not', definition: '', level: 'A1', categories: [], examples: ['Test'], synonyms: [], antonyms: [] })
  const skill = { level: 'B1' as const, theta: 3, se: 0.5, answered: 4, correct: 3 }
  await repo.savePlacement(id, { overall: 'B1', skills: { vocabulary: skill, grammar: skill, reading: skill, listening: skill } })
  return exportBackup(id)
}

it('accepts every exported table and older v1 profiles without optional preferences', async () => {
  const file = await snapshot()
  const settings = file.profiles[0]!.settings
  delete settings.voiceURI
  delete settings.showTranslations
  const parsed = parseBackup(JSON.stringify(file))
  expect(parsed.ok).toBe(true)
  if (!parsed.ok) throw new Error(parsed.error)
  expect(parsed.data).toEqual(JSON.parse(JSON.stringify(file)))
})

it('rejects unsupported versions, truncated settings and damaged rows before merging', async () => {
  const file = await snapshot()
  const profile = file.profiles[0]!
  const state = file.wordStates[0]!
  for (const patch of [
    { schemaVersion: 999 }, { format: 0 }, { exportedAt: -1 },
    { profiles: [{ ...profile, settings: {} }] },
    { profiles: [{ ...profile, settings: { ...profile.settings, uiLang: 'xx' } }] },
    { wordStates: [{ ...state, card: { due: 10 } }] },
    { wordStates: [{ ...state, dna: {} }] },
    { wordStates: [{ ...state, due: 1 }] },
    { attempts: [{ ...file.attempts[0], correct: 'no' }] },
    { reviewLogs: [{ ...file.reviewLogs[0], rating: 0 }] },
    { dailyStats: [{ ...file.dailyStats[0], date: '2026-02-30' }] },
    { placements: [{ ...file.placements[0], skills: {} }] },
    { customWords: [{ ...file.customWords[0], examples: 'text' }] },
    { attempts: [...file.attempts, ...file.attempts] },
    { profiles: [] },
  ]) {
    expect(parseBackup(JSON.stringify({ ...file, ...patch })).ok, JSON.stringify(patch)).toBe(false)
  }
})

it('guards direct imports too and leaves all local tables untouched', async () => {
  const file = await snapshot()
  const p = file.profiles[0]!
  const broken = { ...file, profiles: [{ ...p, name: 'Changed', updatedAt: p.updatedAt + 1 }], schemaVersion: 999 }
  await expect(importBackup(broken)).rejects.toThrow()
  expect(await exportBackup(p.id)).toEqual({ ...file, exportedAt: expect.any(Number) })
})

it('previews a merge without modifying the DB and rechecks timestamps on confirmation', async () => {
  const file = await snapshot()
  const profile = file.profiles[0]!
  const newer = { ...profile, updatedAt: profile.updatedAt + 10, name: 'New' }
  const incoming = { ...file, profiles: [newer] }
  expect((await previewBackup(incoming)).written).toBe(1)
  expect(await db.profiles.get(profile.id)).toEqual(profile)
  await db.profiles.put({ ...profile, updatedAt: newer.updatedAt + 10 })
  expect((await importBackup(incoming)).written).toBe(0)
  expect((await db.profiles.get(profile.id))?.name).toBe(profile.name)
})
