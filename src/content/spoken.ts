/**
 * Texts that ship with a recording, and the file name each one gets.
 * Kept free of runtime imports: `scripts/audio/texts.mjs` loads this file directly in Node.
 */
import type { ListeningItem, Scenario, Story, WeekSet, Word } from './schema'

/** Played by the voice preview in Settings (same text in every interface language). */
export const VOICE_SAMPLE = 'Morning. It’s a beautiful morning, isn’t it?'

export function spokenText(text: string): string {
  return text.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim()
}

/** 53-bit string hash (cyrb53), so a changed sentence can never play an old recording. */
export function audioKey(text: string): string {
  const s = spokenText(text)
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

interface Spoken {
  words: Pick<Word, 'word' | 'examples' | 'transfer'>[]
  listening: Pick<ListeningItem, 'audio'>[]
  stories: Pick<Story, 'paragraphs'>[]
  scenarios: Pick<Scenario, 'nodes'>[]
  weeks: Pick<WeekSet, 'days'>[]
}

export function spokenTexts({ words, listening, stories, scenarios, weeks }: Spoken): string[] {
  return [...new Set([
    VOICE_SAMPLE,
    ...words.flatMap(w => [w.word, ...w.examples, ...(w.transfer ? [w.transfer.text] : [])]),
    ...listening.map(x => x.audio),
    ...stories.flatMap(x => x.paragraphs),
    ...scenarios.flatMap(x => Object.values(x.nodes).map(n => n.line)),
    ...weeks.flatMap(x => x.days.map(d => d.text)),
  ].map(spokenText))]
}
