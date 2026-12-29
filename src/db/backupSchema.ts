import { z } from 'zod'
import { categorySchema, cefrSchema } from '../content/schema'
import { NO_DUE } from './defaults'
import type { Attempt, CustomWord, DailyStat, PlacementResult, Profile, ReviewLogEntry, WordState } from './types'

export const BACKUP_FORMAT = 1
const id = z.string().min(1)
const count = z.int().nonnegative()
const timestamp = count.max(NO_DUE)
const probability = z.number().min(0).max(1)
const owned = { profileId: id, updatedAt: timestamp }
const event = { ...owned, id, at: timestamp }
const totals = { answered: count, correct: count }
const validTotals = (r: { correct: number; answered: number }) => r.correct <= r.answered

const level = cefrSchema.nullable()
const profile = z.object({
  id, name: id, color: id, createdAt: timestamp, updatedAt: timestamp, placementAt: timestamp.nullable(),
  level: z.object({ overall: level, vocabulary: level, grammar: level, reading: level, listening: level }),
  settings: z.object({
    uiLang: z.enum(['tr', 'en']), accent: z.enum(['en-GB', 'en-US']), theme: z.enum(['system', 'light', 'dark']),
    dailyMinutes: z.int().positive(), newWordsPerDay: count,
    fontScale: z.number().min(0.5).max(3), speechRate: z.number().min(0.1).max(10),
    // These preferences were introduced after the first schema-v1 exports.
    learningMode: z.enum(['adaptive', 'nature']).optional(), natureReview: z.enum(['daily', 'spaced']).optional(),
    voiceURI: z.string().optional(), showTranslations: z.boolean().optional(),
    autoPlayAudio: z.boolean(), reminders: z.boolean(), reduceMotion: z.boolean(),
    focusCategories: z.array(categorySchema),
  }),
}) satisfies z.ZodType<Profile>

const channel = z.object({
  n: count, correct: count, ema: probability, lastAt: timestamp.nullable(),
}).refine(c => c.correct <= c.n)
const cardState = count.max(3)
const card = z.object({
  due: timestamp, stability: z.number().nonnegative(), difficulty: z.number().min(0).max(10),
  elapsed_days: count, scheduled_days: count, learning_steps: count, reps: count, lapses: count,
  state: cardState, last_review: timestamp.nullable(),
})
const wordState = z.object({
  natureDay: z.iso.date().optional(), natureTestDay: z.iso.date().optional(), natureStreak: count.optional(),
  technique: z.enum(['standard', 'plan-1']).optional(),
  relearn: z.object({
    sessions: z.array(z.object({ day: z.iso.date(), first: z.boolean() })),
    missed: z.iso.date().optional(), cue: z.string().optional(),
  }).optional(),
  week: z.object({
    group: id, days: z.array(z.object({ day: z.iso.date(), first: z.boolean() })),
    wrote: z.iso.date().optional(), missed: z.iso.date().optional(),
  }).optional(),
  ...owned, wordId: id, status: z.enum(['new', 'learning', 'review', 'suspended']),
  stage: count.max(7), card: card.nullable(), due: timestamp,
  dna: z.object({ recognition: channel, recall: channel, listening: channel, usage: channel }),
  favorite: z.boolean(), introducedAt: timestamp.nullable(),
}).refine(s => s.due === (s.card?.due ?? NO_DUE) && (s.status !== 'review' || s.card !== null)) satisfies z.ZodType<WordState>

const attempt = z.object({
  ...event, itemId: id, wordId: id.optional(), topic: z.string().optional(), level: cefrSchema.optional(),
  kind: z.enum(['meaning-choice', 'reverse-choice', 'recall-typed', 'cloze', 'cloze-context',
    'comprehension', 'listening-word', 'listening-sentence', 'synonym', 'antonym', 'true-false',
    'word-formation', 'matching', 'ordering', 'grammar', 'error-correction', 'reading', 'scenario']),
  skill: z.enum(['vocabulary', 'grammar', 'reading', 'listening']),
  context: z.enum(['learn', 'review', 'practice', 'placement', 'exam']),
  natureReview: z.object({ learned: z.iso.date(), reviewed: z.iso.date(), hintUsed: z.boolean() }).optional(),
  correct: z.boolean(), ms: count, unassisted: z.boolean().optional(), chosen: z.string().optional(), expected: z.string().optional(),
}) satisfies z.ZodType<Attempt>

const review = z.object({
  ...event, wordId: id, rating: z.literal([1, 2, 3, 4]), ms: count,
  stateBefore: cardState, retrievability: probability.nullable(),
}) satisfies z.ZodType<ReviewLogEntry>

const daily = z.object({
  ...owned, ...totals, date: z.iso.date(), activeMs: z.number().nonnegative(), reviews: count, newWords: count,
}).refine(validTotals) satisfies z.ZodType<DailyStat>

const skill = z.object({ ...totals, level: cefrSchema, theta: z.number(), se: z.number().nonnegative() }).refine(validTotals)
const placement = z.object({
  ...event, overall: cefrSchema, skills: z.object({ vocabulary: skill, grammar: skill, reading: skill, listening: skill }),
}) satisfies z.ZodType<PlacementResult>

const texts = z.array(z.string())
const custom = z.object({
  ...owned, id: z.string().startsWith('u-').min(3), word: id, pos: z.string(), level: cefrSchema,
  categories: z.array(categorySchema), tr: id, definition: z.string(), examples: texts, ipa: z.string().optional(),
  synonyms: texts, antonyms: texts, createdAt: timestamp,
}) satisfies z.ZodType<CustomWord>

// Pin the wire schema. A database version bump must not silently accept a new backup shape.
export const backupSchema = z.object({
  app: z.literal('lexora'), format: z.literal(BACKUP_FORMAT), schemaVersion: z.literal([1, 2, 3, 4, 5, 6, 7, 8]), exportedAt: timestamp,
  profiles: z.array(profile), wordStates: z.array(wordState), attempts: z.array(attempt),
  reviewLogs: z.array(review), dailyStats: z.array(daily), placements: z.array(placement), customWords: z.array(custom),
})
export type BackupFile = z.infer<typeof backupSchema>
