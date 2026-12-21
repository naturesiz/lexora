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

// Preserve the exact inflection and punctuation. The marked form gets its own tile.
export function examplePieces(word: Word) {
  const sentence = word.examples[0]
  const parts = sentence && splitCloze(sentence)
  if (parts) {
    const left = parts.before.trim()
    const right = parts.after.trim()
    const tiles = [left, parts.target, right].filter(Boolean)
    if (right && !/[\p{L}\p{N}]/u.test(right)) {
      tiles.pop()
      tiles[tiles.length - 1] += right
    }
    if (tiles.length > 1) return { pieces: tiles, sentence }
  }
  const letters = Array.from(word.word)
  const size = Math.max(1, Math.ceil(letters.length / 3))
  const pieces: string[] = []
  for (let i = 0; i < letters.length; i += size) pieces.push(letters.slice(i, i + size).join(''))
  return { pieces, sentence: undefined }
}

export function tileOrder(pieces: string[], rng?: Rng) {
  const order = shuffleOptions(pieces.map((_, i) => i), rng)
  if (order.length > 1 && order.every((id, i) => pieces[id] === pieces[i])) {
    order.push(order.shift()!)
  }
  return order
}
