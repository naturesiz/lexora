import type { Cefr, GrammarItem, ListeningItem, Passage, Word } from '../../content/schema'
import { CEFR_LEVELS } from '../../content/constants'
import type { QuestionKind } from '../../db/types'
import { uid } from '../../lib/id'
import { pick, sample, shuffle, shuffleOptions, type Rng } from '../random'
import { blankOut, splitCloze, stripBraces, tokenize } from '../text'
import type { Question } from './types'

/**
 * Question engine. Pure functions: (content, rng) → Question.
 * Every generator returns null when the word lacks the data it needs, so callers can fall back.
 * Options are shuffled with Fisher–Yates; the authored order can occur by chance.
 */

export type Lang = 'tr' | 'en'

const L = {
  en: {
    chooseMeaning: 'What does this word mean?',
    chooseWord: 'Which English word matches this meaning?',
    typeWord: 'Type the English word',
    fillBlank: 'Choose the word that completes the sentence',
    fillBlankTyped: 'Type the missing word',
    fillBlankForm: 'Type the missing word in the form the sentence needs',
    comprehension: 'Read the sentence and answer',
    listenWord: 'Listen and choose the word you hear',
    listenSentence: 'Listen. Which word did you hear in the sentence?',
    synonym: 'Choose the word closest in meaning to',
    antonym: 'Choose the word opposite in meaning to',
    trueFalse: 'True or false?',
    formation: (f: string, w: string) => `Which word is the ${f} form of “${w}”?`,
    match: 'Match each word with its meaning',
    order: 'Put the words in the correct order',
    grammar: 'Choose the correct option',
    error: 'Find and fix the mistake',
    reading: 'Read the text and answer',
    listening: 'Listen and answer',
    means: (w: string, m: string) => `“${w}” means “${m}”.`,
    chosenMeans: (c: string, w: string) => `“${c}” is the meaning of “${w}”, not this word.`,
    chosenWordMeans: (c: string, m: string) => `“${c}” means “${m}”.`,
    correctForm: (f: string) => `The sentence needs “${f}”.`,
    true: 'True', false: 'False',
    tfTrue: (w: string, m: string) => `Yes — “${w}” means “${m}”.`,
    tfFalse: (w: string, m: string, real: string) => `No — “${m}” is not the meaning. “${w}” means “${real}”.`,
    posName: { noun: 'noun', verb: 'verb', adjective: 'adjective', adverb: 'adverb' } as Record<string, string>,
  },
  tr: {
    chooseMeaning: 'Bu kelimenin anlamı nedir?',
    chooseWord: 'Bu anlama gelen İngilizce kelime hangisi?',
    typeWord: 'İngilizce kelimeyi yaz',
    fillBlank: 'Cümleyi tamamlayan kelimeyi seç',
    fillBlankTyped: 'Eksik kelimeyi yaz',
    fillBlankForm: 'Eksik kelimeyi cümleye uyan hâliyle yaz',
    comprehension: 'Cümleyi oku ve soruyu cevapla',
    listenWord: 'Dinle ve duyduğun kelimeyi seç',
    listenSentence: 'Dinle. Cümlede hangi kelimeyi duydun?',
    synonym: 'Anlamca en yakın kelimeyi seç:',
    antonym: 'Zıt anlamlı kelimeyi seç:',
    trueFalse: 'Doğru mu, yanlış mı?',
    formation: (f: string, w: string) => `“${w}” kelimesinin ${f} hâli hangisi?`,
    match: 'Kelimeleri anlamlarıyla eşleştir',
    order: 'Kelimeleri doğru sıraya koy',
    grammar: 'Doğru seçeneği işaretle',
    error: 'Hatayı bul ve düzelt',
    reading: 'Metni oku ve cevapla',
    listening: 'Dinle ve cevapla',
    means: (w: string, m: string) => `“${w}” = “${m}”.`,
    chosenMeans: (c: string, w: string) => `Seçtiğin “${c}”, “${w}” kelimesinin anlamı; bu kelimenin değil.`,
    chosenWordMeans: (c: string, m: string) => `Seçtiğin “${c}” kelimesi “${m}” demek.`,
    correctForm: (f: string) => `Cümlede “${f}” olmalı.`,
    true: 'Doğru', false: 'Yanlış',
    tfTrue: (w: string, m: string) => `Evet — “${w}” = “${m}”.`,
    tfFalse: (w: string, m: string, real: string) => `Hayır — “${m}” bu kelimenin anlamı değil. “${w}” = “${real}”.`,
    posName: { noun: 'isim', verb: 'fiil', adjective: 'sıfat', adverb: 'zarf' } as Record<string, string>,
  },
}

export interface GenContext {
  pool: Word[]
  lang: Lang
  rng?: Rng
  /** Example a lesson step must use. Reviews leave it out and get any of them. */
  example?: number
}

/**
 * Give each lesson step its own sentence, so an answer cannot be read off the previous step.
 * The teaching card shows example 0 and the comprehension check has a fixed one.
 * Words with fewer than four examples keep the original order.
 */
export function lessonExample(w: Word, step: 'use' | 'hear' | 'transfer'): number {
  if (w.examples.length < 4) return step === 'transfer' ? 1 : 0
  const free = w.examples.map((_, i) => i).filter(i => i !== 0 && i !== (w.check?.ex ?? 0))
  return { use: free[0]!, transfer: free[1]!, hear: free[2] ?? 0 }[step]
}

/** Personal words can have a single example. */
function exampleIndex(w: Word, ctx: GenContext): number {
  const fixed = ctx.example
  if (fixed !== undefined) return w.examples[fixed] ? fixed : 0
  return Math.floor((ctx.rng ?? Math.random)() * w.examples.length)
}

const levelIdx = (l: Cefr) => CEFR_LEVELS.indexOf(l)

/** Normalised Turkish senses: "meşgul; kalabalık" → {meşgul, kalabalık}. Used so two options never share a meaning. */
function trSenses(tr: string): ReadonlySet<string> {
  let senses = senseCache.get(tr)
  if (!senses) {
    senses = new Set(tr.toLocaleLowerCase('tr').replace(/\([^)]*\)/g, '').split(/[;,/]/).map((x) => x.trim()).filter(Boolean))
    senseCache.set(tr, senses)
  }
  return senses
}
/** Every question compares its word with the whole bank, so each text is split only once. */
const senseCache = new Map<string, ReadonlySet<string>>()

/** Distractor words: same part of speech, closest level first, never the target or its synonyms. */
export function distractorWords(target: Word, pool: Word[], n: number, rng: Rng = Math.random): Word[] {
  const banned = new Set([target.word.toLowerCase(), ...target.synonyms.map((s) => s.toLowerCase())])
  const senses = trSenses(target.tr)
  const candidates = pool.filter((w) =>
    w.id !== target.id && !banned.has(w.word.toLowerCase()) &&
    !w.synonyms.some((s) => s.toLowerCase() === target.word.toLowerCase()) &&
    ![...trSenses(w.tr)].some((x) => senses.has(x)))
  const samePos = candidates.filter((w) => w.pos === target.pos)
  const ranked = shuffle(samePos.length >= n ? samePos : candidates, rng).sort(
    (a, b) => Math.abs(levelIdx(a.level) - levelIdx(target.level)) - Math.abs(levelIdx(b.level) - levelIdx(target.level)),
  )
  // take from the nearest ~3n to keep difficulty sensible, then sample
  return sample(ranked.slice(0, Math.max(n * 3, n)), n, rng)
}

/** Words a learner could reasonably type for the same Turkish prompt. */
export function nearWords(w: Word, pool: Word[]): string[] {
  const senses = trSenses(w.tr)
  const target = w.word.toLowerCase()
  const shared = pool.filter(o => o.id !== w.id &&
    (o.synonyms.some(s => s.toLowerCase() === target) || [...trSenses(o.tr)].some(x => senses.has(x))))
  return [...new Set([...w.synonyms, ...shared.map(o => o.word)].map(x => x.toLowerCase()))].filter(x => x !== target)
}

function base(w: Word, kind: QuestionKind, partial: Omit<Question, 'uid' | 'kind' | 'skill' | 'itemId' | 'wordId' | 'level'>): Question {
  return { uid: uid(), kind, skill: kind.startsWith('listening') ? 'listening' : 'vocabulary', itemId: w.id, wordId: w.id, level: w.level, ...partial }
}

export function meaningChoice(w: Word, ctx: GenContext): Question {
  const t = L[ctx.lang]
  const ds = distractorWords(w, ctx.pool, 3, ctx.rng)
  const whyWrong: Record<string, string> = {}
  for (const d of ds) whyWrong[d.tr] = t.chosenMeans(d.tr, d.word)
  return base(w, 'meaning-choice', {
    format: 'choice', instruction: t.chooseMeaning, prompt: w.word, audio: w.word,
    options: shuffleOptions([w.tr, ...ds.map((d) => d.tr)], ctx.rng), answer: w.tr,
    explanation: `${t.means(w.word, w.tr)} ${w.definition}.`, whyWrong,
  })
}

export function reverseChoice(w: Word, ctx: GenContext): Question {
  const t = L[ctx.lang]
  const ds = distractorWords(w, ctx.pool, 3, ctx.rng)
  const whyWrong: Record<string, string> = {}
  for (const d of ds) whyWrong[d.word] = t.chosenWordMeans(d.word, d.tr)
  return base(w, 'reverse-choice', {
    format: 'choice', instruction: t.chooseWord, prompt: w.tr, context: w.definition,
    options: shuffleOptions([w.word, ...ds.map((d) => d.word)], ctx.rng), answer: w.word,
    explanation: t.means(w.word, w.tr), whyWrong,
  })
}

export function recallTyped(w: Word, ctx: GenContext): Question {
  const t = L[ctx.lang]
  return base(w, 'recall-typed', {
    format: 'typed', instruction: t.typeWord, prompt: w.tr, context: w.definition,
    answer: w.word, accept: [w.word], near: nearWords(w, ctx.pool),
    hint: `${w.word[0]}${'·'.repeat(Math.max(0, w.word.length - 1))} (${w.word.length})`,
    explanation: `${t.means(w.word, w.tr)}${w.examples[0] ? ` — ${stripBraces(w.examples[0])}` : ''}`,
  })
}

/** The listening task plays the actual missing form aloud. */
function listeningDistractors(w: Word, pool: Word[], n: number, rng?: Rng): Array<{ form: string; word: Word }> {
  const ds = distractorWords(w, pool, n, rng)
  return ds.map((d) => {
    const forms = d.examples.map((e) => splitCloze(e)?.target).filter((x): x is string => !!x)
    return { form: pick(forms, rng) ?? d.word, word: d }
  })
}

/** Match common inflections using attested forms only. Unknown forms use typed recall. */
function formClass(word: Word, form: string) {
  const lower = form.toLowerCase()
  if (lower === word.word.toLowerCase()) return 'base'
  return lower.match(/(ing|ed|s)$/)?.[0]
}

function clozeOptions(w: Word, target: string, ctx: GenContext) {
  const shape = formClass(w, target)
  if (!shape) return []
  const forms = new Map<Word, string>()
  const seen = new Set([target.toLowerCase()])
  for (const other of ctx.pool) {
    if (other.pos !== w.pos || other.id === w.id) continue
    const raw = shape === 'base' ? other.word : other.examples
      .map(e => splitCloze(e)?.target)
      .find(f => f && formClass(other, f) === shape)
    if (!raw || seen.has(raw.toLowerCase())) continue
    seen.add(raw.toLowerCase())
    const first = /^[A-Z]/.test(target) ? raw.charAt(0).toUpperCase() : raw.charAt(0).toLowerCase()
    forms.set(other, first + raw.slice(1))
  }
  return distractorWords(w, [...forms.keys()], 3, ctx.rng).map(word => ({ word, form: forms.get(word)! }))
}

export function cloze(w: Word, ctx: GenContext): Question | null {
  const idx = exampleIndex(w, ctx)
  const ex = w.examples[idx]
  const parts = ex ? splitCloze(ex) : null
  if (!ex || !parts) return null
  const t = L[ctx.lang]
  const ds = clozeOptions(w, parts.target, ctx)
  const common = {
    prompt: blankOut(ex), context: w.tr, answer: parts.target,
    explanation: `${t.correctForm(parts.target)} ${t.means(w.word, w.tr)}`,
    audio: stripBraces(ex), translation: w.examplesTr?.[idx],
  }
  if (ds.length < 2) {
    return base(w, 'cloze', {
      ...common, format: 'typed', instruction: t.fillBlankTyped, accept: [parts.target], near: nearWords(w, ctx.pool),
    })
  }
  const whyWrong: Record<string, string> = {}
  for (const d of ds) whyWrong[d.form] = t.chosenWordMeans(d.form, d.word.tr)
  return base(w, 'cloze', {
    ...common, format: 'choice', instruction: t.fillBlank, whyWrong,
    options: shuffleOptions([parts.target, ...ds.map(d => d.form)], ctx.rng),
  })
}

/** Second context: typed cloze with first-letter hint, using a different example sentence. */
export function clozeContext(w: Word, ctx: GenContext): Question | null {
  const idx = exampleIndex(w, ctx)
  const ex = w.examples[idx]
  const parts = ex ? splitCloze(ex) : null
  if (!ex || !parts) return null
  const t = L[ctx.lang]
  return base(w, 'cloze-context', {
    format: 'typed', instruction: t.fillBlankTyped, prompt: blankOut(ex), context: w.tr,
    answer: parts.target, accept: [parts.target], near: nearWords(w, ctx.pool),
    hint: `${parts.target[0]}${'·'.repeat(Math.max(0, parts.target.length - 1))}`,
    explanation: `${t.correctForm(parts.target)} ${t.means(w.word, w.tr)}`, audio: stripBraces(ex),
    translation: w.examplesTr?.[idx],
  })
}

/** A word asked in the sentence of a story or dialogue. The learner gets the meaning and has to produce the form. */
export function storyCloze(w: Word, sentence: string, ctx: GenContext): Question | null {
  const parts = splitCloze(sentence)
  if (!parts) return null
  const t = L[ctx.lang]
  return base(w, 'cloze-context', {
    format: 'typed', instruction: t.fillBlankForm, prompt: blankOut(sentence), context: w.tr,
    answer: parts.target, accept: [parts.target], near: nearWords(w, ctx.pool).filter(x => x !== parts.target.toLowerCase()),
    hint: `${parts.target[0]}${'·'.repeat(Math.max(0, parts.target.length - 1))}`,
    explanation: `${t.correctForm(parts.target)} ${t.means(w.word, w.tr)}`,
  })
}

export function comprehension(w: Word, ctx: GenContext): Question | null {
  const exIdx = w.check?.ex ?? 0
  const ex = w.examples[exIdx]
  if (!w.check || !ex) return null
  const t = L[ctx.lang]
  const correct = w.check.options[0] as string
  return base(w, 'comprehension', {
    format: 'choice', instruction: t.comprehension, context: stripBraces(ex), prompt: w.check.q,
    options: shuffleOptions(w.check.options, ctx.rng), answer: correct,
    explanation: `${t.means(w.word, w.tr)} ${w.definition}.`, audio: stripBraces(ex),
    translation: w.examplesTr?.[exIdx],
  })
}

export function listeningWord(w: Word, ctx: GenContext): Question {
  const t = L[ctx.lang]
  const ds = distractorWords(w, ctx.pool, 3, ctx.rng)
  return base(w, 'listening-word', {
    format: 'choice', instruction: t.listenWord, prompt: '', audio: w.word, audioOnly: true,
    options: shuffleOptions([w.word, ...ds.map((d) => d.word)], ctx.rng), answer: w.word,
    explanation: `${t.means(w.word, w.tr)}${w.ipa ? ` ${w.ipa}` : ''}`,
  })
}

export function listeningSentence(w: Word, ctx: GenContext): Question | null {
  const idx = exampleIndex(w, ctx)
  const ex = w.examples[idx]
  const parts = ex ? splitCloze(ex) : null
  if (!ex || !parts) return null
  const t = L[ctx.lang]
  const ds = listeningDistractors(w, ctx.pool, 3, ctx.rng)
  return base(w, 'listening-sentence', {
    format: 'choice', instruction: t.listenSentence, prompt: '', audio: stripBraces(ex), audioOnly: true,
    context: blankOut(ex),
    options: shuffleOptions([...new Set([parts.target, ...ds.map((d) => d.form)])], ctx.rng), answer: parts.target,
    explanation: `“${stripBraces(ex)}” — ${t.means(w.word, w.tr)}`,
    translation: w.examplesTr?.[idx],
  })
}

function relationQuestion(w: Word, ctx: GenContext, kind: 'synonym' | 'antonym'): Question | null {
  const list = kind === 'synonym' ? w.synonyms : w.antonyms
  const target = pick(list.filter((s) => !s.includes(' ')), ctx.rng) ?? pick(list, ctx.rng)
  if (!target) return null
  const t = L[ctx.lang]
  const banned = new Set([...w.synonyms, ...w.antonyms, w.word].map((s) => s.toLowerCase()))
  const ds = distractorWords(w, ctx.pool, 6, ctx.rng).filter((d) => !banned.has(d.word.toLowerCase())).slice(0, 3)
  if (ds.length < 2) return null
  const whyWrong: Record<string, string> = {}
  for (const d of ds) whyWrong[d.word] = t.chosenWordMeans(d.word, d.tr)
  return base(w, kind, {
    format: 'choice', instruction: kind === 'synonym' ? t.synonym : t.antonym, prompt: w.word, audio: w.word,
    options: shuffleOptions([target, ...ds.map((d) => d.word)], ctx.rng), answer: target,
    explanation: `${t.means(w.word, w.tr)} ${kind === 'synonym' ? '≈' : '≠'} ${target}`, whyWrong,
  })
}
export const synonymQ = (w: Word, ctx: GenContext) => relationQuestion(w, ctx, 'synonym')
export const antonymQ = (w: Word, ctx: GenContext) => relationQuestion(w, ctx, 'antonym')

export function trueFalse(w: Word, ctx: GenContext): Question {
  const t = L[ctx.lang]
  const rng = ctx.rng ?? Math.random
  const isTrue = rng() < 0.5
  const other = distractorWords(w, ctx.pool, 1, rng)[0]
  const shown = isTrue || !other ? w.tr : other.tr
  const truth = shown === w.tr
  return base(w, 'true-false', {
    format: 'choice', instruction: t.trueFalse, prompt: `${w.word} = ${shown}`, audio: w.word,
    options: [t.true, t.false], answer: truth ? t.true : t.false,
    explanation: truth ? t.tfTrue(w.word, w.tr) : t.tfFalse(w.word, shown, w.tr),
  })
}

const FORM_TAG = /^(.+?)\s*\((n|v|adj|adv)\b[^)]*\)$/
const TAG_TO_POS: Record<string, string> = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' }

export function parseFamily(entry: string): { form: string; pos: string } | null {
  const m = FORM_TAG.exec(entry.trim())
  if (!m || !m[1] || !m[2]) return null
  if (entry.includes('plural') || entry.includes('past') || entry.includes('comparative')) return null
  return { form: m[1].trim(), pos: TAG_TO_POS[m[2]] ?? m[2] }
}

export function wordFormation(w: Word, ctx: GenContext): Question | null {
  const forms = w.family.map(parseFamily).filter((f): f is { form: string; pos: string } => !!f && f.pos !== w.pos && !f.form.includes(' '))
  // An isolated prompt cannot disambiguate two derivatives of the same part of speech.
  const target = pick(forms.filter(f => f.form !== w.word && forms.every(other => other === f || other.pos !== f.pos)), ctx.rng)
  if (!target) return null
  const t = L[ctx.lang]
  const excluded = new Set([w.word, ...forms.map(f => f.form)].map(x => x.toLowerCase()))
  const others = new Map<string, string>()
  for (const other of ctx.pool) {
    if (other.id === w.id) continue
    for (const entry of other.family) {
      const f = parseFamily(entry)
      if (f?.pos !== target.pos || f.form.includes(' ')) continue
      const key = f.form.toLowerCase()
      if (!excluded.has(key)) others.set(key, f.form)
    }
  }
  if (others.size < 2) return null
  const options = [target.form, ...sample([...others.values()], 3, ctx.rng)]
  const posName = t.posName[target.pos] ?? target.pos
  return base(w, 'word-formation', {
    format: 'choice', instruction: t.formation(posName, w.word), prompt: w.word, audio: w.word,
    options: shuffleOptions(options, ctx.rng), answer: target.form,
    explanation: `${w.word} (${t.posName[w.pos] ?? w.pos}) → ${target.form} (${posName}). ${t.means(w.word, w.tr)}`,
  })
}

export function matching(words: Word[], ctx: GenContext): Question | null {
  const set = words.slice(0, 4)
  if (set.length < 3) return null
  const t = L[ctx.lang]
  const first = set[0] as Word
  return {
    uid: uid(), kind: 'matching', format: 'match', skill: 'vocabulary', itemId: set.map((w) => w.id).join('+'),
    instruction: t.match, prompt: '', pairs: set.map((w) => [w.word, w.tr] as [string, string]),
    answer: set.map((w) => `${w.word}=${w.tr}`).join('; '), level: first.level,
    explanation: set.map((w) => t.means(w.word, w.tr)).join(' '),
  }
}

export function ordering(w: Word, ctx: GenContext): Question | null {
  const fits = w.examples.filter((e) => tokenize(e).length >= 4 && tokenize(e).length <= 12)
  const wanted = w.examples[exampleIndex(w, ctx)]
  const ex = wanted && fits.includes(wanted) ? wanted : fits[0]
  if (!ex) return null
  const tokens = tokenize(ex)
  const t = L[ctx.lang]
  return base(w, 'ordering', {
    format: 'order', instruction: t.order, prompt: w.tr, tokens: shuffleOptions(tokens, ctx.rng),
    answer: tokens.join(' '), explanation: stripBraces(ex), audio: stripBraces(ex),
    translation: w.examplesTr?.[w.examples.indexOf(ex)],
  })
}

/* ---------- Non-word content ---------- */

export function grammarQuestion(item: GrammarItem, lang: Lang, rng?: Rng): Question {
  const t = L[lang]
  const correct = item.options[0] as string
  const whyWrong: Record<string, string> = {}
  item.options.forEach((o, i) => { const why = item.why?.[i]; if (i > 0 && why) whyWrong[o] = why })
  return {
    uid: uid(), kind: item.type === 'error' ? 'error-correction' : 'grammar', format: 'choice', skill: 'grammar',
    itemId: item.id, topic: item.topic, level: item.level,
    instruction: item.type === 'error' ? t.error : t.grammar, prompt: item.prompt,
    options: shuffleOptions(item.options, rng), answer: correct, explanation: item.explanation, whyWrong,
  }
}

export function readingQuestion(p: Passage, qIndex: number, lang: Lang, rng?: Rng): Question | null {
  const q = p.questions[qIndex]
  if (!q) return null
  return {
    uid: uid(), kind: 'reading', format: 'choice', skill: 'reading', itemId: `${p.id}#${qIndex}`, level: p.level,
    instruction: L[lang].reading, contextTitle: p.title, context: p.text, prompt: q.q,
    options: shuffleOptions(q.options, rng), answer: q.options[0] as string, explanation: q.explanation,
  }
}

export function listeningQuestion(item: ListeningItem, lang: Lang, rng?: Rng): Question {
  return {
    uid: uid(), kind: 'listening-sentence', format: 'choice', skill: 'listening', itemId: item.id, level: item.level,
    instruction: L[lang].listening, prompt: item.q, audio: item.audio, audioOnly: true,
    options: shuffleOptions(item.options, rng), answer: item.options[0] as string,
    // The text of the recording on its own, then the reason.
    explanation: `${item.audio}\n\n${item.explanation}`,
  }
}

/* ---------- Mixed review generation ---------- */

export type WordGenerator = (w: Word, ctx: GenContext) => Question | null

export const GENERATORS: Record<string, WordGenerator> = {
  'meaning-choice': meaningChoice,
  'reverse-choice': reverseChoice,
  'recall-typed': recallTyped,
  cloze,
  'cloze-context': clozeContext,
  comprehension,
  'listening-word': listeningWord,
  'listening-sentence': listeningSentence,
  synonym: synonymQ,
  antonym: antonymQ,
  'true-false': trueFalse,
  'word-formation': wordFormation,
  ordering,
}

/** Try kinds in order; first non-null wins. Always ends with meaning-choice as a safe fallback. */
export function firstAvailable(w: Word, kinds: string[], ctx: GenContext): Question {
  for (const k of kinds) {
    const g = GENERATORS[k]
    const q = g ? g(w, ctx) : null
    if (q) return q
  }
  return meaningChoice(w, ctx)
}
