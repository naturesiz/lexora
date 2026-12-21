import type { Cefr } from '../../content/schema'
import type { QuestionKind, Skill } from '../../db/types'

export type QuestionFormat = 'choice' | 'typed' | 'match' | 'order'

export interface Question {
  /** Unique per generated instance */
  uid: string
  kind: QuestionKind
  format: QuestionFormat
  skill: Skill
  itemId: string
  wordId?: string
  topic?: string
  level?: Cefr
  /** Short instruction, e.g. "Choose the meaning" */
  instruction: string
  /** Main stimulus (word, sentence or question) */
  prompt: string
  /** Optional longer context (passage, full sentence) */
  context?: string
  contextTitle?: string
  /** Text to be spoken with TTS */
  audio?: string
  /** Hide prompt until audio is played (listening) */
  audioOnly?: boolean
  options?: string[]
  /** Correct option text (choice) or canonical answer (typed / order) */
  answer: string
  accept?: string[]
  /** Words with a similar meaning (typed). They redirect the learner and are never graded. */
  near?: string[]
  /** Matching pairs: left → right */
  pairs?: Array<[string, string]>
  /** Ordering tokens (already shuffled) */
  tokens?: string[]
  /** Hint shown on request (typed) */
  meaningHint?: string
  /** Letters shown from the start. The answer counts as assisted. */
  support?: string
  hint?: string
  exactSpelling?: boolean
  /** Always shown after answering */
  explanation: string
  /** Turkish translation of the sentence; shown only after answering */
  translation?: string
  /** Extra explanation keyed by the wrong option the learner chose */
  whyWrong?: Record<string, string>
}

export interface AnswerResult {
  correct: boolean
  /** typed answers with a small typo */
  typo?: boolean
  hintUsed?: boolean
  unassisted?: boolean
  chosen: string
  ms: number
}
