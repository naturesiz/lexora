import type { Word } from '../../content/schema'
import { framesEn } from '../../i18n/teaching/en'
import { framesTr } from '../../i18n/teaching/tr'
import type { UiLang } from '../../db/types'
import { splitCloze } from '../../engine/text'
import { shuffleOptions, type Rng } from '../../engine/random'

function label(key: string, lang: UiLang) {
  const dictionary = lang === 'tr' ? framesTr : framesEn
  return Object.hasOwn(dictionary, key) ? dictionary[key as keyof typeof framesEn] : undefined
}

export function teachingCues(word: Word, lang: UiLang) {
  const id = word.word === word.id ? word.id : ''
  const frames = [0, 1, 2].flatMap(i => label(`frame.${id}.${i}`, lang) ?? [])
  const contrasts = [0, 1].flatMap(i => label(`contrast.${id}.${i}`, lang) ?? [])
  return { frames, contrasts }
}

const MAX_TILES = 7
// Only orders checked by hand. Moving an adverb is not safe in every sentence.
const OTHER_ORDERS: Record<string, string[]> = {
  'He {deliberately} ignored my message.': ['He ignored my message deliberately', 'Deliberately he ignored my message'],
  'My English is {gradually} getting better.': ['My English is getting better gradually', 'Gradually my English is getting better'],
  'I {sometimes} walk to work.': ['Sometimes I walk to work', 'I walk to work sometimes'],
  '{Suddenly} the lights went out.': ['The lights suddenly went out', 'The lights went out suddenly'],
  'I have {already} seen this film.': ['I have seen this film already'],
  'I have {recently} started a new course.': ['I have started a new course recently', 'Recently I have started a new course'],
  'He {surreptitiously} checked his phone during dinner.': ['During dinner he surreptitiously checked his phone', 'He checked his phone surreptitiously during dinner'],
  'We {often} go to the beach in summer.': ['We go to the beach often in summer', 'Often we go to the beach in summer', 'In summer we often go to the beach'],
}
const OPENERS = new Set(['a', 'an', 'the', 'he', 'she', 'it', 'we', 'they', 'you', 'my', 'your', 'his', 'her', 'our', 'their',
  'this', 'that', 'these', 'those', 'there', 'in', 'on', 'at', 'after', 'before', 'if', 'when', 'please', 'can', 'could', 'do', 'does', 'did', 'is',
  'some', 'many', 'both', 'how', 'keep', 'leave', 'older', 'doctors', 'children', 'teachers',
  "it's", "don't", "we're", "he's", "she's", "what's", "there's", 'all', 'always', 'are', 'be', 'beneath', 'biting', 'breakfast', 'by', 'call', 'climate',
  'coffee', 'constant', 'cutting', 'cycling', 'despite', 'elephants', 'experts', 'fame', 'families', 'fish', 'good', 'heavy', 'high', 'hurry',
  'immigration', 'investors', 'luckily', 'misinformation', 'new', 'one', 'passengers', 'photos', 'planting', 'plastic', 'prices', 'put', 'raise',
  'scientists', 'short', 'smartphones', 'solar', 'someone', 'talks', 'taxis', 'technology', 'thousands', 'translators', 'travel', 'two',
  'vegetables', 'voters', 'wear', 'what', 'young',
  'bad', 'compromise', 'cooking', 'divers', 'email', 'everyone', 'jeans', 'lack', 'last', 'learning', 'low', 'nothing',
  'oil', 'over', 'send', 'shared', 'smoking', 'stress', 'water', 'who'])

function chunks(words: string[], size: number) {
  const out: string[] = []
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(' '))
  return out
}
const words = (text: string) => text.split(/\s+/).map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean)

// The marked form keeps its own tile. Capitals and punctuation would give the order away.
export function examplePieces(word: Word) {
  const sentence = word.examples[0]
  const parts = sentence && splitCloze(sentence)
  if (parts) {
    const before = words(parts.before)
    const after = words(parts.after)
    const size = Math.max(1, Math.ceil((before.length + after.length) / (MAX_TILES - 1)))
    const pieces = [...chunks(before, size), parts.target, ...chunks(after, size)]
    const opener = pieces[0]!.split(' ')[0]!
    if (OPENERS.has(opener.toLowerCase())) pieces[0] = opener.toLowerCase() + pieces[0]!.slice(opener.length)
    if (pieces.length > 1) return { pieces, sentence }
  }
  const letters = Array.from(word.word)
  const size = Math.max(1, Math.ceil(letters.length / 3))
  const pieces: string[] = []
  for (let i = 0; i < letters.length; i += size) pieces.push(letters.slice(i, i + size).join(''))
  return { pieces, sentence: undefined }
}

/** Judge a finished attempt as a whole. `kept` counts the opening tiles that already match the example. */
export function checkOrder(chosen: string[], pieces: string[], sentence?: string) {
  let kept = 0
  while (kept < pieces.length && chosen[kept] === pieces[kept]) kept++
  if (kept === pieces.length) return { verdict: 'example', kept } as const
  const text = chosen.join(' ').toLowerCase()
  const other = chosen.length === pieces.length && sentence && OTHER_ORDERS[sentence]?.some(x => x.toLowerCase() === text)
  return { verdict: other ? 'other' : 'wrong', kept } as const
}

export function tileOrder(pieces: string[], rng?: Rng) {
  const order = shuffleOptions(pieces.map((_, i) => i), rng)
  if (order.length > 1 && order.every((id, i) => pieces[id] === pieces[i])) {
    order.push(order.shift()!)
  }
  return order
}
