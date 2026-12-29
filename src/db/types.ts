import type { Category, Cefr } from '../content/schema'

/** Every user-owned record carries `profileId` (data isolation) and `updatedAt` (future sync). */

export type Skill = 'vocabulary' | 'grammar' | 'reading' | 'listening'
export const SKILLS: Skill[] = ['vocabulary', 'grammar', 'reading', 'listening']

export type ThemeMode = 'system' | 'light' | 'dark'
export type UiLang = 'tr' | 'en'
export type Accent = 'en-GB' | 'en-US'

export interface ProfileSettings {
  uiLang: UiLang
  accent: Accent
  dailyMinutes: number
  newWordsPerDay: number
  theme: ThemeMode
  fontScale: number
  speechRate: number
  learningMode?: 'adaptive' | 'nature'
  /** Nature only. 'spaced' lets words written unaided three days in a row wait for their FSRS date. Default: every word daily. */
  natureReview?: 'daily' | 'spaced'
  /** Chosen speech voice (voiceURI); empty = best available voice for the accent */
  voiceURI?: string
  /** Show the Turkish translation under example sentences on tap */
  showTranslations?: boolean
  autoPlayAudio: boolean
  reminders: boolean
  focusCategories: Category[]
  reduceMotion: boolean
}

export interface SkillLevels {
  overall: Cefr | null
  vocabulary: Cefr | null
  grammar: Cefr | null
  reading: Cefr | null
  listening: Cefr | null
}

export interface Profile {
  id: string
  name: string
  color: string
  createdAt: number
  updatedAt: number
  level: SkillLevels
  placementAt: number | null
  settings: ProfileSettings
}

/** Serialisable FSRS card (dates stored as epoch ms). */
export interface StoredCard {
  due: number
  stability: number
  difficulty: number
  elapsed_days: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  state: number
  last_review: number | null
}

/** One evidence channel of Word DNA: exponentially weighted accuracy. */
export interface DnaChannel {
  n: number
  correct: number
  ema: number
  lastAt: number | null
}

export type DnaKey = 'recognition' | 'recall' | 'listening' | 'usage'
export type WordDna = Record<DnaKey, DnaChannel>

/** Progress in the Lasting tab (engine/relearn.ts). Days are local calendar keys. */
export interface Relearn {
  /** One entry per day the word was written from memory. `first`: on the first try, without a hint. */
  sessions: { day: string; first: boolean }[]
  /** Last day with a mistake or a hint. */
  missed?: string
  /** The learner's own link to the word. */
  cue?: string
}

/** One word of a seven-day set (engine/week.ts). Days are local calendar keys. */
export interface WeekProgress {
  /** The ids of the three words that are studied together, joined with "+". */
  group: string
  /** One entry per finished day. `first`: written on the first try, without a hint. */
  days: { day: string; first: boolean }[]
  /** Last day the word was written from memory. */
  wrote?: string
  /** Last day with a mistake or a hint while writing it from memory. */
  missed?: string
}

export type WordStatus = 'new' | 'learning' | 'review' | 'suspended'

export interface WordState {
  profileId: string
  wordId: string
  natureDay?: string
  natureTestDay?: string
  /** Days in a row the word was written without help in the Nature review. Absent before v0.13. */
  natureStreak?: number
  /** How the word was first taught. Absent for words started before v0.10. */
  technique?: 'standard' | 'plan-1'
  /** Set while the word is in the Lasting tab and kept after it is finished. Absent before v0.25. */
  relearn?: Relearn
  /** Set while the word is in a seven-day set and kept after the set is finished. Absent before v0.32. */
  week?: WeekProgress
  status: WordStatus
  /** Index of the next step in the in-session learning loop (see engine/learningLoop.ts). */
  stage: number
  card: StoredCard | null
  /** Mirror of card.due for indexing; Infinity-like large number when no card. */
  due: number
  dna: WordDna
  favorite: boolean
  introducedAt: number | null
  updatedAt: number
}

export type QuestionKind =
  | 'meaning-choice' | 'reverse-choice' | 'recall-typed' | 'cloze' | 'cloze-context'
  | 'comprehension' | 'listening-word' | 'listening-sentence' | 'synonym' | 'antonym'
  | 'true-false' | 'word-formation' | 'matching' | 'ordering'
  | 'grammar' | 'error-correction' | 'reading' | 'scenario'

export interface Attempt {
  /** Local calendar keys captured only for Nature quick reviews. */
  natureReview?: { learned: string; reviewed: string; hintUsed: boolean }
  /** No hint, typo or interruption. Unknown for legacy answers. */
  unassisted?: boolean
  id: string
  profileId: string
  at: number
  kind: QuestionKind
  skill: Skill
  itemId: string
  wordId?: string
  topic?: string
  level?: Cefr
  correct: boolean
  ms: number
  chosen?: string
  expected?: string
  context: 'learn' | 'review' | 'practice' | 'placement' | 'exam'
  updatedAt: number
}

export interface ReviewLogEntry {
  id: string
  profileId: string
  wordId: string
  at: number
  rating: 1 | 2 | 3 | 4
  ms: number
  stateBefore: number
  retrievability: number | null
  updatedAt: number
}

export interface DailyStat {
  profileId: string
  /** Local date YYYY-MM-DD */
  date: string
  activeMs: number
  reviews: number
  newWords: number
  answered: number
  correct: number
  updatedAt: number
}

export interface PlacementSkillResult {
  level: Cefr
  theta: number
  se: number
  answered: number
  correct: number
}

export interface PlacementResult {
  id: string
  profileId: string
  at: number
  overall: Cefr
  skills: Record<Skill, PlacementSkillResult>
  updatedAt: number
}

export interface CustomWord {
  id: string
  profileId: string
  word: string
  pos: string
  level: Cefr
  categories: Category[]
  tr: string
  definition: string
  examples: string[]
  ipa?: string
  synonyms: string[]
  antonyms: string[]
  createdAt: number
  updatedAt: number
}
