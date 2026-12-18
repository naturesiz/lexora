import { content } from '../../content'
import { CEFR_LEVELS, type Cefr, type Word } from '../../content/schema'
import type { Attempt, Profile, Skill, WordState } from '../../db/types'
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

function grammarSet(levels: Cefr[], attempts: Attempt[], n: number, lang: Lang, topic?: string): Question[] {
  const wrongIds = new Set(attempts.filter((a) => !a.correct && a.skill === 'grammar').map((a) => a.itemId))
  const items = content.grammarItems.filter((g) => (topic ? g.topic === topic : levels.includes(g.level)))
  // wrong-before first, then unseen, then the rest
  const seen = new Set(attempts.map((a) => a.itemId))
  const ranked = shuffle(items).sort((a, b) => Number(wrongIds.has(b.id)) - Number(wrongIds.has(a.id)) || Number(seen.has(a.id)) - Number(seen.has(b.id)))
  return ranked.slice(0, n).map((g) => grammarQuestion(g, lang))
}

function wordQuestions(ws: Word[], states: Map<string, WordState>, pool: Word[], lang: Lang): Question[] {
  const qs = ws.map((w) => {
    const s = states.get(w.id)
    return s ? firstAvailable(w, adaptiveReviewKinds(s.dna), { pool, lang }) : meaningChoice(w, { pool, lang })
  })
  if (ws.length >= 4) {
    const m = matching(sample(ws, 4), { pool, lang })
    if (m) qs.splice(Math.min(3, qs.length), 0, m)
  }
  return qs
}

export function buildQuiz(params: URLSearchParams, d: QuizData): BuiltQuiz {
  const preset = params.get('preset') ?? 'skill'
  const lang = d.lang
  const stateMap = new Map(d.states.map((s) => [s.wordId, s]))
  const byId = new Map(d.words.map((w) => [w.id, w]))
  const learned = d.states.filter((s) => s.card && s.card.reps > 0).map((s) => byId.get(s.wordId)).filter((w): w is Word => !!w)

  if (preset === 'topic') {
    const topic = params.get('topic') ?? ''
    return { questions: grammarSet([], d.attempts, 8, lang, topic), lessonTopic: topic }
  }

  if (preset === 'skill') {
    const skill = (params.get('skill') ?? 'grammar') as Skill
    const lv = d.profile.level[skill]
    if (skill === 'grammar') return { questions: grammarSet(near(lv), d.attempts, 8, lang) }
    if (skill === 'reading') {
      const ps = shuffle(content.passages.filter((p) => near(lv, 0).includes(p.level))).concat(shuffle(content.passages.filter((p) => near(lv).includes(p.level))))
      const chosen = [...new Map(ps.map((p) => [p.id, p])).values()].slice(0, 2)
      return { questions: chosen.flatMap((p) => p.questions.map((_, i) => readingQuestion(p, i, lang)).filter((q): q is Question => !!q)) }
    }
    if (skill === 'listening') {
      const items = shuffle(content.listening.filter((l) => near(lv).includes(l.level))).slice(0, 6)
      const wordListen = sample(learned, 3).map((w) => firstAvailable(w, ['listening-sentence', 'listening-word'], { pool: d.words, lang }))
      return { questions: shuffle([...items.map((l) => listeningQuestion(l, lang)), ...wordListen]) }
    }
    const ws = learned.length >= 6 ? sample(learned, 10) : sample(d.words.filter((w) => near(d.profile.level.vocabulary).includes(w.level)), 10)
    return { questions: wordQuestions(ws, stateMap, d.words, lang) }
  }

  if (preset === 'exam') {
    const exam = params.get('exam')
    const now = Date.now()
    if (exam === 'mostMissed') {
      const ws = wordWeaknesses(d.attempts).slice(0, 20).map((x) => byId.get(x.wordId)).filter((w): w is Word => !!w)
      return { questions: wordQuestions(ws, stateMap, d.words, lang) }
    }
    if (exam === 'recent') {
      const ws = d.states.filter((s) => s.introducedAt && s.introducedAt > now - 30 * DAY_MS && s.card).map((s) => byId.get(s.wordId)).filter((w): w is Word => !!w)
      return { questions: wordQuestions(sample(ws, 20), stateMap, d.words, lang) }
    }
    if (exam === 'grammar') {
      const level = (params.get('level') ?? 'B2') as Cefr
      return { questions: grammarSet([level], d.attempts, 10, lang) }
    }
    if (exam === 'forgetting') {
      const ws = memoryRadar(d.states, now).filter((p) => p.zone !== 'safe').slice(0, 15).map((p) => byId.get(p.wordId)).filter((w): w is Word => !!w)
      return { questions: wordQuestions(ws, stateMap, d.words, lang) }
    }
    // mixed 10 minutes
    const lv = d.profile.level
    const vocab = wordQuestions(sample(learned.length >= 5 ? learned : d.words.filter((w) => near(lv.vocabulary).includes(w.level)), 8), stateMap, d.words, lang)
    const gram = grammarSet(near(lv.grammar), d.attempts, 6, lang)
    const passage = shuffle(content.passages.filter((p) => near(lv.reading).includes(p.level)))[0]
    const read = passage ? passage.questions.map((_, i) => readingQuestion(passage, i, lang)).filter((q): q is Question => !!q) : []
    const listen = shuffle(content.listening.filter((l) => near(lv.listening).includes(l.level))).slice(0, 4).map((l) => listeningQuestion(l, lang))
    return { questions: [...shuffle([...vocab, ...gram, ...listen]), ...read], timeLimitMs: 10 * 60_000 }
  }
  return { questions: [] }
}

export function examAvailability(d: Pick<QuizData, 'states' | 'attempts'>) {
  const now = Date.now()
  return {
    mostMissed: wordWeaknesses(d.attempts).length,
    recent: d.states.filter((s) => s.introducedAt && s.introducedAt > now - 30 * DAY_MS && s.card).length,
    forgetting: memoryRadar(d.states, now).filter((p) => p.zone !== 'safe').length,
  }
}
