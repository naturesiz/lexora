import { z } from 'zod'

/**
 * Content pack schemas.
 * Authoring convention: in every `options` array the FIRST option is the correct one.
 * The engine always shuffles options before display (see engine/random.ts).
 * In vocabulary examples the target form is wrapped in braces: "She was {reluctant} to…".
 */

import { CEFR_LEVELS, CATEGORIES, POS } from './constants.ts'

export const cefrSchema = z.enum(CEFR_LEVELS)
export type Cefr = z.infer<typeof cefrSchema>

export const categorySchema = z.enum(CATEGORIES)
export type Category = z.infer<typeof categorySchema>

export const posSchema = z.enum(POS)
export type PartOfSpeech = z.infer<typeof posSchema>

const optionsSchema = z.array(z.string().min(1)).min(2).max(6)

const exampleSchema = z.string().regex(/\{[^}]+\}/, 'example must mark the target word with {braces}')

export const wordSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  word: z.string().min(1),
  pos: posSchema,
  level: cefrSchema,
  categories: z.array(categorySchema).min(1),
  ipa: z.string().optional(),
  tr: z.string().min(1),
  definition: z.string().min(1),
  examples: z.array(exampleSchema).min(1),
  /** Turkish translation of each example, same order (optional, revealed on tap) */
  examplesTr: z.array(z.string()).optional(),
  /** An unseen sentence for the transfer question. Never shown while teaching. */
  transfer: z.object({ text: exampleSchema, tr: z.string().min(1) }).optional(),
  hint: z.string().optional(),
  synonyms: z.array(z.string()).default([]),
  antonyms: z.array(z.string()).default([]),
  family: z.array(z.string()).default([]),
  collocations: z.array(z.string()).default([]),
  /** Comprehension check; `ex` = index of the example sentence it is about (default 0) */
  check: z.object({ q: z.string(), options: optionsSchema, ex: z.number().int().min(0).optional() }).optional(),
})
export type Word = z.infer<typeof wordSchema>

export const vocabPackSchema = z.object({
  id: z.string(),
  kind: z.literal('vocabulary'),
  title: z.string(),
  version: z.number().int(),
  license: z.string(),
  items: z.array(wordSchema),
})

export const grammarTopicSchema = z.object({
  id: z.string(),
  level: cefrSchema,
  title: z.string(),
  titleTr: z.string(),
  summary: z.string(),
  summaryTr: z.string().optional(),
  rules: z.array(z.string()),
  examples: z.array(z.string()),
})
export type GrammarTopic = z.infer<typeof grammarTopicSchema>

export const grammarItemSchema = z.object({
  id: z.string(),
  level: cefrSchema,
  topic: z.string(),
  type: z.enum(['choice', 'error']),
  prompt: z.string(),
  options: optionsSchema,
  explanation: z.string(),
  why: z.array(z.string().nullable()).optional(),
})
export type GrammarItem = z.infer<typeof grammarItemSchema>

export const grammarPackSchema = z.object({
  id: z.string(),
  kind: z.literal('grammar'),
  title: z.string(),
  version: z.number().int(),
  license: z.string(),
  topics: z.array(grammarTopicSchema),
  items: z.array(grammarItemSchema),
})

const comprehensionQuestionSchema = z.object({
  q: z.string(),
  options: optionsSchema,
  explanation: z.string(),
})
export type ComprehensionQuestion = z.infer<typeof comprehensionQuestionSchema>

export const passageSchema = z.object({
  id: z.string(),
  level: cefrSchema,
  title: z.string(),
  text: z.string(),
  questions: z.array(comprehensionQuestionSchema).min(1),
})
export type Passage = z.infer<typeof passageSchema>

export const readingPackSchema = z.object({
  id: z.string(),
  kind: z.literal('reading'),
  title: z.string(),
  version: z.number().int(),
  license: z.string(),
  passages: z.array(passageSchema),
})

export const listeningItemSchema = comprehensionQuestionSchema.extend({
  id: z.string(),
  level: cefrSchema,
  audio: z.string(),
})
export type ListeningItem = z.infer<typeof listeningItemSchema>

export const listeningPackSchema = z.object({
  id: z.string(),
  kind: z.literal('listening'),
  title: z.string(),
  version: z.number().int(),
  license: z.string(),
  items: z.array(listeningItemSchema),
})

/**
 * A story or dialogue may mark target forms with {braces}. `words` then names the word of each mark, in reading order.
 * A dialogue is read node by node: the line first, then its replies.
 */
export const storySchema = z.object({
  writingPrompt: z.object({ en: z.string().min(1), tr: z.string().min(1) }).optional(),
  id: z.string(),
  level: cefrSchema,
  title: z.string(),
  words: z.array(z.string()),
  paragraphs: z.array(z.string()).min(1),
  /** Turkish translation of each paragraph, same order (optional, revealed on tap) */
  paragraphsTr: z.array(z.string()).optional(),
  questions: z.array(comprehensionQuestionSchema),
})
export type Story = z.infer<typeof storySchema>

export const storiesPackSchema = z.object({
  id: z.string(),
  kind: z.literal('stories'),
  title: z.string(),
  version: z.number().int(),
  license: z.string(),
  stories: z.array(storySchema),
})

export const scenarioChoiceSchema = z.object({
  text: z.string(),
  next: z.string(),
  quality: z.enum(['great', 'ok', 'awkward']),
  feedback: z.string(),
  feedbackTr: z.string().optional(),
})
export const scenarioNodeSchema = z.object({
  speaker: z.string(),
  line: z.string(),
  lineTr: z.string().optional(),
  choices: z.array(scenarioChoiceSchema),
})
export const scenarioSchema = z.object({
  id: z.string(),
  level: cefrSchema,
  title: z.string(),
  setting: z.string(),
  settingTr: z.string().optional(),
  words: z.array(z.string()).optional(),
  start: z.string(),
  nodes: z.record(z.string(), scenarioNodeSchema),
})
export type Scenario = z.infer<typeof scenarioSchema>
export type ScenarioChoice = z.infer<typeof scenarioChoiceSchema>

export const scenariosPackSchema = z.object({
  id: z.string(),
  kind: z.literal('scenarios'),
  title: z.string(),
  version: z.number().int(),
  license: z.string(),
  scenarios: z.array(scenarioSchema),
})

/** Three words and one short text for each of the seven days. Every text marks each word once with {braces}. */
export const weekSetSchema = z.object({
  id: z.string(),
  level: cefrSchema,
  title: z.string(),
  titleTr: z.string(),
  words: z.array(z.string()).length(3),
  days: z.array(z.object({ text: z.string().min(1), tr: z.string().min(1), question: comprehensionQuestionSchema })).length(7),
})
export type WeekSet = z.infer<typeof weekSetSchema>

export const weeksPackSchema = z.object({
  id: z.string(),
  kind: z.literal('weeks'),
  title: z.string(),
  version: z.number().int(),
  license: z.string(),
  sets: z.array(weekSetSchema),
})

export const packSchema = z.discriminatedUnion('kind', [
  vocabPackSchema, grammarPackSchema, readingPackSchema, listeningPackSchema, storiesPackSchema, scenariosPackSchema, weeksPackSchema,
])
export type ContentPack = z.infer<typeof packSchema>
