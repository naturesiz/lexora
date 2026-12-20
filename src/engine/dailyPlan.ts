import type { Skill } from '../db/types'

/**
 * Daily plan: what to study today, so the learner never has to decide.
 * Order follows learning science: retrieval of due material first (protects memory),
 * then new material, then targeted weakness practice.
 * The plan adapts: big review backlog → fewer new words; short time budget → items trimmed.
 */

export type PlanKind = 'review' | 'learn' | 'radar' | 'skill' | 'mistakes' | 'placement'

export interface PlanItem {
  kind: PlanKind
  count: number
  minutes: number
  done: number
  skill?: Skill
  topic?: string
  reason: 'natureReview' | 'natureLearn' | 'due' | 'goal' | 'backlog' | 'fading' | 'weakest' | 'mistakes' | 'noPlacement'
}

export interface PlanInput {
  dueCount: number
  fadingCount: number
  newWordsGoal: number
  newWordsAvailable: number
  dailyMinutes: number
  weakestSkill: Skill | null
  weakTopic: string | null
  hasPlacement: boolean
  doneToday: { reviews: number; newWords: number; skillMinutes: number }
}

const SEC_PER_REVIEW = 10
const SEC_PER_NEW_WORD = 75
const SEC_PER_RADAR = 15

export function buildDailyPlan(input: PlanInput): PlanItem[] {
  const items: PlanItem[] = []
  const budget = input.dailyMinutes * 60
  let used = 0

  if (!input.hasPlacement) {
    items.push({ kind: 'placement', count: 20, minutes: 8, done: 0, reason: 'noPlacement' })
  }

  // 1. Reviews due (one session within remaining time)
  const reviewCap = Math.min(40, Math.floor(budget / SEC_PER_REVIEW))
  const reviewCount = Math.min(input.dueCount, reviewCap)
  if (reviewCount > 0 || input.doneToday.reviews > 0) {
    used += reviewCount * SEC_PER_REVIEW
    items.push({ kind: 'review', count: reviewCount + input.doneToday.reviews, done: input.doneToday.reviews, minutes: Math.max(1, Math.ceil(reviewCount * SEC_PER_REVIEW / 60)), reason: 'due' })
  }

  // 2. New words — throttled when the review backlog is large (prevents review avalanches)
  let goal = input.newWordsGoal
  let reason: PlanItem['reason'] = 'goal'
  if (input.dueCount > 80) { goal = 0; reason = 'backlog' }
  else if (input.dueCount > 40) { goal = Math.ceil(goal / 2); reason = 'backlog' }
  const remainingBudget = Math.max(0, budget - used)
  const affordable = Math.floor(remainingBudget / SEC_PER_NEW_WORD)
  const remainingNew = Math.max(0, goal - input.doneToday.newWords)
  const newCount = Math.min(remainingNew, affordable, input.newWordsAvailable)
  if (newCount > 0 || input.doneToday.newWords > 0) {
    used += newCount * SEC_PER_NEW_WORD
    items.push({ kind: 'learn', count: newCount + input.doneToday.newWords, done: input.doneToday.newWords, minutes: Math.max(1, Math.ceil(newCount * SEC_PER_NEW_WORD / 60)), reason })
  }

  // 3. Memory Radar — words that are fading but not yet due
  const radarCount = Math.min(input.fadingCount, 10, Math.floor((budget - used) / SEC_PER_RADAR))
  if (radarCount >= 3) {
    used += radarCount * SEC_PER_RADAR
    items.push({ kind: 'radar', count: radarCount, done: 0, minutes: Math.max(1, Math.ceil(radarCount * SEC_PER_RADAR / 60)), reason: 'fading' })
  }

  // 4. Weakness work
  if (budget - used < 180) return items
  if (input.weakTopic && budget - used >= 240) {
    items.push({ kind: 'mistakes', count: 6, done: 0, minutes: 4, topic: input.weakTopic, reason: 'mistakes' })
  } else if (input.weakestSkill) {
    const mins = Math.max(3, Math.min(8, Math.round((budget - used) / 60)))
    items.push({ kind: 'skill', count: 6, done: Math.min(6, Math.round(input.doneToday.skillMinutes)), minutes: mins, skill: input.weakestSkill, reason: 'weakest' })
  }

  return items
}

export function planMinutes(items: PlanItem[]): number {
  return items.reduce((a, i) => a + (i.done >= i.count ? 0 : i.minutes), 0)
}

export function planProgress(items: PlanItem[]): number {
  const total = items.reduce((a, i) => a + i.count, 0)
  if (!total) return 0
  return items.reduce((a, i) => a + Math.min(i.done, i.count), 0) / total
}
