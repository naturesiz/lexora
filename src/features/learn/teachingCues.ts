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
export const OTHER_ORDERS: Record<string, string[]> = {
  'There is no {milk} in the fridge.': ['In the fridge there is no milk'],
  'There is a cat on my {chair}.': ['On my chair there is a cat'],
  'There is a lot of {snow} in the garden.': ['In the garden there is a lot of snow'],
  'The baby {cries} when she is hungry.': ['When she is hungry the baby cries'],
  'Our team can {win} the game today.': ['Today our team can win the game'],
  'My feet {hurt} after the long walk.': ['After the long walk my feet hurt'],
  'Clean water is {scarce} in this region.': ['In this region clean water is scarce'],
  'A good map is {indispensable} in these mountains.': ['In these mountains a good map is indispensable'],
  'The old roof {collapsed} under the snow.': ['Under the snow the old roof collapsed'],
  'He {deliberately} ignored my message.': ['He ignored my message deliberately', 'Deliberately he ignored my message'],
  'My English is {gradually} getting better.': ['My English is getting better gradually', 'Gradually my English is getting better'],
  'I {sometimes} walk to work.': ['Sometimes I walk to work', 'I walk to work sometimes'],
  '{Suddenly} the lights went out.': ['The lights suddenly went out', 'The lights went out suddenly'],
  'I have {already} seen this film.': ['I have seen this film already'],
  'I have {recently} started a new course.': ['I have started a new course recently', 'Recently I have started a new course'],
  'He {surreptitiously} checked his phone during dinner.': ['During dinner he surreptitiously checked his phone', 'He checked his phone surreptitiously during dinner'],
  'We {often} go to the beach in summer.': ['We go to the beach often in summer', 'Often we go to the beach in summer', 'In summer we often go to the beach'],
  'There is an apple in my {bag}.': ['In my bag there is an apple'],
  'There are red flowers in the {garden}.': ['In the garden there are red flowers'],
  'The city is beautiful at {night}.': ['At night the city is beautiful'],
  'I swim three times a {week}.': ['Three times a week I swim'],
  'They {danced} together all evening.': ['All evening they danced together', 'They danced all evening together'],
  'He {wears} the same blue coat every winter.': ['Every winter he wears the same blue coat'],
  'He felt {lonely} in the new city.': ['In the new city he felt lonely'],
  'Dinner will be {ready} in ten minutes.': ['In ten minutes dinner will be ready'],
  'She works well under {pressure}.': ['Under pressure she works well'],
  'She {adjusted} the mirror before driving off.': ['Before driving off she adjusted the mirror'],
  'Two sisters {established} the bakery in 1952.': ['In 1952 two sisters established the bakery'],
  'Smallpox was {eradicated} in 1980.': ['In 1980 smallpox was eradicated'],
  'In {hindsight}, we should have left earlier.': ['We should have left earlier in hindsight'],
  'Some drivers {flout} the law every day.': ['Every day some drivers flout the law'],
  'Spring weather in the mountains is {capricious}.': ['In the mountains spring weather is capricious'],
  "{Perhaps} she didn't hear the phone.": ["She didn't hear the phone perhaps", "She perhaps didn't hear the phone"],
  'Read the question {carefully} before you answer.': ['Before you answer read the question carefully', 'Carefully read the question before you answer'],
  'He looks angry, but he is {actually} very kind.': ['He looks angry but actually he is very kind'],
  'The fire spread {rapidly} through the dry grass.': ['The fire rapidly spread through the dry grass', 'The fire spread through the dry grass rapidly'],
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
  'oil', 'over', 'send', 'shared', 'smoking', 'stress', 'water', 'who',
  'dinner', 'even', 'money', 'nobody', 'opening', 'read', 'relations', 'sleep', 'smallpox', 'speaking', 'spring', 'street', 'strong', 'tea', 'working', 'years'])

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
