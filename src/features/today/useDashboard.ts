import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from '../../db/db'
import { content } from '../../content/study'
import type { Profile, Skill, WordState, Attempt, DailyStat } from '../../db/types'
import { SKILLS } from '../../db/types'
import { CEFR_LEVELS } from '../../content/schema'
import { memoryRadar, radarSummary } from '../../engine/memoryRadar'
import { buildDailyPlan, type PlanItem } from '../../engine/dailyPlan'
import { topicWeaknesses } from '../../engine/mistakes'
import { selectNewWords } from '../../engine/wordSelection'
import { DAY_MS, dateKey, lastNDays } from '../../lib/date'
import { useWords } from '../../state/hooks'

export interface SkillAccuracy { skill: Skill; accuracy: number | null; n: number }

export function skillAccuracy(attempts: Attempt[]): SkillAccuracy[] {
  return SKILLS.map((skill) => {
    const xs = attempts.filter((a) => a.skill === skill && a.context !== 'placement')
    return { skill, n: xs.length, accuracy: xs.length ? xs.filter((a) => a.correct).length / xs.length : null }
  })
}

/** Weakest skill: recent accuracy when there is enough evidence (≥ 8 answers), else placement levels. */
export function weakestSkills(p: Profile, acc: SkillAccuracy[]): Skill[] {
  const measured = acc.filter((a) => a.n >= 8 && a.accuracy != null)
  if (measured.length >= 2) return measured.sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0)).slice(0, 2).map((a) => a.skill)
  const lv = SKILLS.map((s) => ({ s, i: p.level[s] ? CEFR_LEVELS.indexOf(p.level[s]!) : null })).filter((x) => x.i != null)
  if (lv.length < 2) return []
  const min = Math.min(...lv.map((x) => x.i as number))
  const max = Math.max(...lv.map((x) => x.i as number))
  if (min === max) return []
  return lv.filter((x) => x.i === min).map((x) => x.s)
}

export function useDashboard(p: Profile) {
  const now = Date.now()
  const words = useWords(p.id)
  const states = useLiveQuery(() => db.wordStates.where('profileId').equals(p.id).toArray(), [p.id])
  const since = now - 30 * DAY_MS
  const attempts = useLiveQuery(() => db.attempts.where('[profileId+at]').between([p.id, since], [p.id, Infinity]).toArray(), [p.id])
  const days = lastNDays(7, now)
  const stats = useLiveQuery(() => db.dailyStats.where('[profileId+date]').between([p.id, days[0] as string], [p.id, days[6] as string], true, true).toArray(), [p.id, days[0]])

  return useMemo(() => {
    if (!words || !states || !attempts || !stats) return null
    const stateMap = new Map<string, WordState>(states.map((s) => [s.wordId, s]))
    const due = states.filter((s) => (s.status === 'review' || s.status === 'learning') && s.card && s.due <= now)
    const radar = memoryRadar(states, now)
    const radarCounts = radarSummary(radar)
    const fadingNotDue = radar.filter((r) => r.zone !== 'safe' && (stateMap.get(r.wordId)?.due ?? 0) > now)
    const today = stats.find((s) => s.date === dateKey(now))
    const byDay = new Map<string, DailyStat>(stats.map((s) => [s.date, s]))
    const week = days.map((d) => ({ date: d, stat: byDay.get(d) }))
    const acc = skillAccuracy(attempts)
    const weakest = weakestSkills(p, acc)
    const weakTopics = topicWeaknesses(attempts, now)
    const nextNew = selectNewWords(words.words, stateMap, p.level.vocabulary, p.settings.focusCategories, 5)
    const freshAvailable = selectNewWords(words.words, stateMap, p.level.vocabulary, [], 999).length
    const inProgress = states.filter((s) => s.status === 'learning' && !s.card).length
    const todayAttempts = attempts.filter((a) => dateKey(a.at) === dateKey(now) && a.context !== 'placement')
    const skillMinutesToday = todayAttempts.filter((a) => a.skill !== 'vocabulary').length

    const plan: PlanItem[] = buildDailyPlan({
      dueCount: due.length,
      fadingCount: fadingNotDue.length,
      newWordsGoal: p.settings.newWordsPerDay,
      newWordsAvailable: freshAvailable + inProgress,
      dailyMinutes: p.settings.dailyMinutes,
      weakestSkill: weakest[0] ?? (p.placementAt ? 'grammar' : null),
      weakTopic: weakTopics[0]?.topic ?? null,
      hasPlacement: !!p.placementAt || !!p.level.overall,
      doneToday: { reviews: today?.reviews ?? 0, newWords: today?.newWords ?? 0, skillMinutes: skillMinutesToday },
    })
    return {
      words, stateMap, states, due, radar, radarCounts, today, week, acc, weakest, weakTopics, plan, nextNew,
      learnedCount: states.filter((s) => s.card && s.card.reps > 0).length,
      grammarTopicFor: content.grammarTopics.find((g) => g.level === (p.level.grammar ?? 'A2')) ?? content.grammarTopics[0],
    }
  }, [words, states, attempts, stats, p]) // eslint-disable-line react-hooks/exhaustive-deps
}

export function planRoute(item: PlanItem): string {
  switch (item.kind) {
    case 'review': return '/session/review'
    case 'learn': return '/session/learn'
    case 'radar': return '/session/review?source=radar'
    case 'skill': return `/session/quiz?preset=skill&skill=${item.skill ?? 'grammar'}`
    case 'mistakes': return `/session/quiz?preset=topic&topic=${encodeURIComponent(item.topic ?? '')}`
    case 'placement': return '/placement'
  }
}
