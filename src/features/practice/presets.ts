import { content } from '../../content'
import { CEFR_LEVELS } from '../../content/constants'
import type { Cefr, Word } from '../../content/schema'
import type { Attempt, Profile, Skill, WordState } from '../../db/types'
import { lastWordKinds } from '../../engine/lastWordKinds'
import { adaptiveReviewKinds } from '../../engine/learningLoop'
import { memoryRadar } from '../../engine/memoryRadar'
import { wordWeaknesses } from '../../engine/mistakes'
import { firstAvailable, grammarQuestion, listeningQuestion, matching, meaningChoice, readingQuestion, type Lang } from '../../engine/questions/generate'
import type { Question } from '../../engine/questions/types'
import { sample, shuffle } from '../../engine/random'
import { DAY_MS } from '../../lib/date'

export interface QuizData {
  profile: Profile
  words: Word[]
  states: WordState[]
  attempts: Attempt[]
  lang: Lang
}

export interface BuiltQuiz { questions: Question[]; timeLimitMs?: number; lessonTopic?: string }

const near = (level: Cefr | null, spread = 1): Cefr[] => {
  const i = CEFR_LEVELS.indexOf(level ?? 'A2')
  return CEFR_LEVELS.filter((_, k) => Math.abs(k - i) <= spread)
}

/** Items whose last answer was wrong come first, then new ones, then the longest unseen. */
function grammarSet(levels: Cefr[], attempts: Attempt[], n: number, lang: Lang, topic?: string): Question[] {
  const last = new Map<string, Attempt>()
  for (const a of attempts) if (a.skill === 'grammar' && a.at >= (last.get(a.itemId)?.at ?? 0)) last.set(a.itemId, a)
  const rank = (id: string) => { const a = last.get(id); return !a ? 1 : a.correct ? 2 : 0 }
  const items = content.grammarItems.filter((g) => (topic ? g.topic === topic : levels.includes(g.level)))
  const ranked = shuffle(items).sort((a, b) => rank(a.id) - rank(b.id) || (last.get(a.id)?.at ?? 0) - (last.get(b.id)?.at ?? 0))
  return ranked.slice(0, n).map((g) => grammarQuestion(g, lang))
}

/** Material not answered yet comes first, the learner's own level before its neighbours. After that, the longest unseen. */
function freshest<T extends { level: Cefr }>(items: T[], level: Cefr | null, attempts: Attempt[], keys: (item: T) => string[]): T[] {
  const last = new Map<string, number>()
  for (const a of attempts) last.set(a.itemId, Math.max(last.get(a.itemId) ?? 0, a.at))
  const seenAt = (item: T) => Math.min(...keys(item).map(k => last.get(k) ?? 0))
  const own = near(level, 0)
  return shuffle(items.filter(x => near(level).includes(x.level))).sort((a, b) => {
    const [x, y] = [seenAt(a), seenAt(b)]
    return Number(x > 0) - Number(y > 0) || Number(own.includes(b.level)) - Number(own.includes(a.level)) || x - y
  })
}
const freshPassages = (level: Cefr | null, attempts: Attempt[]) =>
  freshest(content.passages, level, attempts, p => p.questions.map((_, i) => `${p.id}#${i}`))
const freshListening = (level: Cefr | null, attempts: Attempt[]) => freshest(content.listening, level, attempts, l => [l.id])

function wordQuestions(ws: Word[], states: Map<string, WordState>, pool: Word[], lang: Lang, attempts: Attempt[], vocabularyOnly = false): Question[] {
  const recent = lastWordKinds(attempts)
  const qs = ws.map((w) => {
    const s = states.get(w.id)
    if (!s) {
      if (!vocabularyOnly) return meaningChoice(w, { pool, lang })
      return firstAvailable(w, shuffle(['meaning-choice', 'reverse-choice']), { pool, lang })
    }
    const kinds = adaptiveReviewKinds(s.dna, Math.random, recent.get(w.id))
    return firstAvailable(w, vocabularyOnly ? kinds.filter(k => !k.startsWith('listening')) : kinds, { pool, lang })
  })
  if (!vocabularyOnly && ws.length >= 4) {
    const m = matching(sample(ws, 4), { pool, lang })
    if (m) qs.splice(Math.min(3, qs.length), 0, m)
  }
  return qs
}

function eligibleHistory(d: Pick<QuizData, 'states' | 'attempts'>) {
  const paused = new Set(d.states.filter(s => s.status === 'suspended').map(s => s.wordId))
  return {
    paused,
    states: d.states.filter(s => !paused.has(s.wordId)),
    attempts: d.attempts.filter(a => !a.wordId || !paused.has(a.wordId)),
  }
}

export function buildQuiz(params: URLSearchParams, d: QuizData): BuiltQuiz {
  const preset = params.get('preset') ?? 'skill'
  const lang = d.lang
  const { paused, states, attempts } = eligibleHistory(d)
  const words = d.words.filter(w => !paused.has(w.id))
  const stateMap = new Map(states.map((s) => [s.wordId, s]))
  const byId = new Map(words.map((w) => [w.id, w]))
  const learned = states.filter((s) => s.card && s.card.reps > 0).map((s) => byId.get(s.wordId)).filter((w): w is Word => !!w)

  const requested = Math.floor(Number(params.get('n')))
  const limit = requested > 0 ? Math.min(6, requested) : undefined
  if (preset === 'topic') {
    const topic = params.get('topic') ?? ''
    return { questions: grammarSet([], attempts, limit ?? 8, lang, topic), lessonTopic: topic }
  }

  if (preset === 'skill') {
    const skill = (params.get('skill') ?? 'grammar') as Skill
    const lv = d.profile.level[skill]
    if (skill === 'grammar') return { questions: grammarSet(near(lv), attempts, limit ?? 8, lang) }
    if (skill === 'reading') {
      const chosen = freshPassages(lv, attempts).slice(0, 2)
      return { questions: chosen.flatMap((p) => p.questions.map((_, i) => readingQuestion(p, i, lang)).filter((q): q is Question => !!q)).slice(0, limit) }
    }
    if (skill === 'listening') {
      const items = freshListening(lv, attempts).slice(0, 6)
      const wordListen = sample(learned, 3).map((w) => firstAvailable(w, ['listening-sentence', 'listening-word'], { pool: words, lang }))
      return { questions: shuffle([...items.map((l) => listeningQuestion(l, lang)), ...wordListen]).slice(0, limit) }
    }
    if (limit) {
      // Adaptive word questions can be listening. Keep a planned vocabulary set on skill.
      const preferred = learned.length >= limit ? learned : words.filter(w => near(lv).includes(w.level))
      const ws = sample(preferred.length >= limit ? preferred : words, limit)
      return { questions: wordQuestions(ws, stateMap, words, lang, attempts, true) }
    }
    const ws = learned.length >= 6 ? sample(learned, 10) : sample(words.filter((w) => near(d.profile.level.vocabulary).includes(w.level)), 10)
    return { questions: wordQuestions(ws, stateMap, words, lang, attempts) }
  }

  if (preset === 'exam') {
    const exam = params.get('exam')
    const now = Date.now()
    if (exam === 'mostMissed') {
      const ws = wordWeaknesses(attempts).slice(0, 20).map((x) => byId.get(x.wordId)).filter((w): w is Word => !!w)
      return { questions: wordQuestions(ws, stateMap, words, lang, attempts) }
    }
    if (exam === 'recent') {
      const ws = states.filter((s) => s.introducedAt && s.introducedAt > now - 30 * DAY_MS && s.card).map((s) => byId.get(s.wordId)).filter((w): w is Word => !!w)
      return { questions: wordQuestions(sample(ws, 20), stateMap, words, lang, attempts) }
    }
    if (exam === 'grammar') {
      const level = (params.get('level') ?? 'B2') as Cefr
      return { questions: grammarSet([level], attempts, 10, lang) }
    }
    if (exam === 'forgetting') {
      const ws = memoryRadar(states, now).filter((p) => p.zone !== 'safe').slice(0, 15).map((p) => byId.get(p.wordId)).filter((w): w is Word => !!w)
      return { questions: wordQuestions(ws, stateMap, words, lang, attempts) }
    }
    // mixed 10 minutes
    const lv = d.profile.level
    const vocab = wordQuestions(sample(learned.length >= 5 ? learned : words.filter((w) => near(lv.vocabulary).includes(w.level)), 8), stateMap, words, lang, attempts)
    const gram = grammarSet(near(lv.grammar), attempts, 6, lang)
    const passage = freshPassages(lv.reading, attempts)[0]
    const read = passage ? passage.questions.map((_, i) => readingQuestion(passage, i, lang)).filter((q): q is Question => !!q) : []
    const listen = freshListening(lv.listening, attempts).slice(0, 4).map((l) => listeningQuestion(l, lang))
    return { questions: [...shuffle([...vocab, ...gram, ...listen]), ...read], timeLimitMs: 10 * 60_000 }
  }
  return { questions: [] }
}

export function examAvailability(d: Pick<QuizData, 'states' | 'attempts'>) {
  const now = Date.now()
  const { states, attempts } = eligibleHistory(d)
  return {
    mostMissed: wordWeaknesses(attempts).length,
    recent: states.filter((s) => s.introducedAt && s.introducedAt > now - 30 * DAY_MS && s.card).length,
    forgetting: memoryRadar(states, now).filter((p) => p.zone !== 'safe').length,
  }
}
