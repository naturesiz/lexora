import type { Attempt, DailyStat, ReviewLogEntry, Skill, WordState } from '../../db/types'
import { SKILLS } from '../../db/types'
import { channelStrength, FULL_EVIDENCE } from '../../engine/dna'
import { retrievability } from '../../engine/fsrs'
import { learningScore, masteryBand, type MasteryBand } from '../../engine/learningScore'
import { DAY_MS, dateKey, lastNDays, startOfDay } from '../../lib/date'

/** Pure analytics over real records. Every metric returns null when evidence is insufficient. */

export const MIN = { accuracy: 10, retention: 10, skill: 5, weekReviews: 5 }

export function vocabularyTotals(states: WordState[], now = Date.now()) {
  const learned = states.filter((s) => s.card && s.card.reps > 0)
  let retained = 0
  let active = 0
  let passive = 0
  for (const s of learned) {
    retained += retrievability(s.card, now) ?? 0
    const recall = s.dna.recall
    if (recall.n >= FULL_EVIDENCE && channelStrength(recall) >= 0.7) active++
    else passive++
  }
  return { learned: learned.length, retained: Math.round(retained), active, passive }
}

export function retentionRate(logs: ReviewLogEntry[], now = Date.now()): number | null {
  const xs = logs.filter((l) => l.at >= now - 30 * DAY_MS && l.stateBefore === 2)
  if (xs.length < MIN.retention) return null
  return xs.filter((l) => l.rating > 1).length / xs.length
}

export function answerAccuracy(attempts: Attempt[], earlier = { answered: 0, correct: 0 }): number | null {
  const xs = attempts.filter((a) => a.context !== 'placement')
  const answered = earlier.answered + xs.length
  if (answered < MIN.accuracy) return null
  return (earlier.correct + xs.filter((a) => a.correct).length) / answered
}

export function vocabularyGrowth(states: WordState[], days = 30, now = Date.now()) {
  const keys = lastNDays(days, now)
  const start = startOfDay(now) - (days - 1) * DAY_MS
  let base = states.filter((s) => s.card && s.introducedAt != null && s.introducedAt < start).length
  const perDay = new Map<string, number>()
  for (const s of states) {
    if (!s.card || s.introducedAt == null || s.introducedAt < start) continue
    const k = dateKey(s.introducedAt)
    perDay.set(k, (perDay.get(k) ?? 0) + 1)
  }
  const activeDays = perDay.size
  const points = keys.map((k) => { base += perDay.get(k) ?? 0; return { x: k.slice(5).replace('-', '/'), y: base } })
  return activeDays >= 2 ? points : null
}

export function retentionTrend(logs: ReviewLogEntry[], weeks = 8, now = Date.now()) {
  const out: Array<{ x: string; y: number }> = []
  for (let w = weeks - 1; w >= 0; w--) {
    const end = startOfDay(now) + DAY_MS - w * 7 * DAY_MS
    const begin = end - 7 * DAY_MS
    const xs = logs.filter((l) => l.at >= begin && l.at < end && l.stateBefore === 2)
    if (xs.length >= MIN.weekReviews) out.push({ x: dateKey(begin).slice(5).replace('-', '/'), y: Math.round((xs.filter((l) => l.rating > 1).length / xs.length) * 100) })
  }
  return out.length >= 2 ? out : null
}

export function skillAccuracy30(attempts: Attempt[], now = Date.now()): Record<Skill, number | null> {
  const xs = attempts.filter((a) => a.at >= now - 30 * DAY_MS && a.context !== 'placement')
  return Object.fromEntries(SKILLS.map((s) => {
    const ys = xs.filter((a) => a.skill === s)
    return [s, ys.length >= MIN.skill ? ys.filter((a) => a.correct).length / ys.length : null]
  })) as Record<Skill, number | null>
}

export function calendar(stats: DailyStat[], days = 112, now = Date.now()) {
  const m = new Map(stats.map((s) => [s.date, s]))
  return lastNDays(days, now).map((d) => ({ date: d, value: Math.round((m.get(d)?.activeMs ?? 0) / 60000) + ((m.get(d)?.answered ?? 0) + (m.get(d)?.reviews ?? 0) > 0 ? 1 : 0) }))
}

export function masteryDistribution(states: WordState[], now = Date.now()): Record<MasteryBand, number> {
  const out: Record<MasteryBand, number> = { new: 0, fragile: 0, developing: 0, solid: 0, mastered: 0 }
  for (const s of states) {
    if (!s.introducedAt) continue
    out[masteryBand(learningScore(s, now).score)]++
  }
  return out
}

export function periodTotals(stats: DailyStat[], period: 'week' | 'month', count: number, now = Date.now(), locale = 'en-GB') {
  const out: Array<{ label: string; value: number; newWords: number }> = []
  for (let i = count - 1; i >= 0; i--) {
    let begin: Date, end: Date
    if (period === 'week') {
      const e = new Date(startOfDay(now) + DAY_MS - i * 7 * DAY_MS)
      end = e
      begin = new Date(e.getTime() - 7 * DAY_MS)
    } else {
      const d = new Date(now)
      begin = new Date(d.getFullYear(), d.getMonth() - i, 1)
      end = new Date(d.getFullYear(), d.getMonth() - i + 1, 1)
    }
    const bk = dateKey(begin), ek = dateKey(end)
    const xs = stats.filter((s) => s.date >= bk && s.date < ek)
    out.push({
      label: period === 'week' ? bk.slice(5).replace('-', '/') : begin.toLocaleDateString(locale, { month: 'short' }),
      value: xs.reduce((a, s) => a + s.answered + s.reviews, 0),
      newWords: xs.reduce((a, s) => a + s.newWords, 0),
    })
  }
  return out
}
