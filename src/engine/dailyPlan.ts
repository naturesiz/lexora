import type { Attempt, Skill } from '../db/types'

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
  topicAvailable?: number
  skillAvailable?: number
  doneToday: { reviews: number; newWords: number; answers: Pick<Attempt, 'skill' | 'topic' | 'context'>[] }
}

const SEC_PER_REVIEW = 10
const SEC_PER_NEW_WORD = 75
const SEC_PER_RADAR = 15

export function buildDailyPlan(input: PlanInput): PlanItem[] {
  const items: PlanItem[] = []
  const budget = Math.max(0, Math.floor(input.dailyMinutes)) * 60
  let used = 0

  if (!input.hasPlacement && budget >= 480) {
    used += 480
    items.push({ kind: 'placement', count: 20, minutes: 8, done: 0, reason: 'noPlacement' })
  }

  // 1. Reviews due (one session within remaining time)
  const reviewCap = Math.min(40, Math.floor((budget - used) / SEC_PER_REVIEW))
  const reviewCount = Math.min(input.dueCount, reviewCap)
  if (reviewCount > 0 || input.doneToday.reviews > 0) {
    used += Math.ceil(reviewCount * SEC_PER_REVIEW / 60) * 60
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
    used += Math.ceil(newCount * SEC_PER_NEW_WORD / 60) * 60
    items.push({ kind: 'learn', count: newCount + input.doneToday.newWords, done: input.doneToday.newWords, minutes: Math.max(1, Math.ceil(newCount * SEC_PER_NEW_WORD / 60)), reason })
  }

  // 3. Memory Radar — words that are fading but not yet due
  const radarCount = Math.min(input.fadingCount, 10, Math.floor((budget - used) / SEC_PER_RADAR))
  if (radarCount >= 3) {
    used += Math.ceil(radarCount * SEC_PER_RADAR / 60) * 60
    items.push({ kind: 'radar', count: radarCount, done: 0, minutes: Math.max(1, Math.ceil(radarCount * SEC_PER_RADAR / 60)), reason: 'fading' })
  }

  // Progress is a count of relevant answers, never elapsed minutes.
  const topic = input.weakTopic
  const skill = topic ? 'grammar' : input.weakestSkill
  if (skill) {
    const available = topic ? input.topicAvailable : input.skillAvailable
    // Two passages of two questions keep reading within the learner's adjacent levels.
    const count = Math.min(skill === 'reading' ? 4 : 6, available ?? 6)
    const done = Math.min(count, input.doneToday.answers.filter(a =>
      a.context !== 'placement' && a.skill === skill && (!topic || a.topic === topic)).length)
    const minutes = Math.ceil((count - done) * (topic ? 40 : 30) / 60)
    if (count && minutes * 60 <= budget - used) {
      items.push(topic
        ? { kind: 'mistakes', count, done, minutes, topic, reason: 'mistakes' }
        : { kind: 'skill', count, done, minutes, skill, reason: 'weakest' })
    }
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
