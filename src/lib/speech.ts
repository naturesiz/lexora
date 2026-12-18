/**
 * Pronunciation via the Web Speech API (free, on-device, works offline on iOS/macOS).
 *
 * Why voices sounded robotic: iOS/macOS expose ~40 "novelty" voices (Albert, Zarvox, Bad News…) and low-quality
 * "compact" voices, and the first en-US voice in the list is often a novelty one. We rank voices instead:
 * user choice > Premium/Enhanced/Neural/Natural > known natural voices > others, and never pick novelty voices.
 */
import type { Accent } from '../db/types'

let voices: SpeechSynthesisVoice[] = []

function refresh() {
  if (typeof speechSynthesis === 'undefined') return
  voices = speechSynthesis.getVoices()
}
if (typeof speechSynthesis !== 'undefined') {
  refresh()
  speechSynthesis.addEventListener?.('voiceschanged', refresh)
}

const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|fred|good news|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley)\b/i
const QUALITY = /(premium|enhanced|neural|natural|online|wavenet|studio)/i
// Voices that sound natural on common platforms (Apple, Google, Microsoft)
const GOOD = /^(ava|samantha|allison|susan|zoe|evan|nathan|tom|joelle|noelle|daniel|serena|kate|oliver|arthur|martha|stephanie|jamie|google (us|uk) english|microsoft (aria|jenny|guy|sonia|libby|ryan|ava|andrew|emma|brian))/i

export function speechSupported(): boolean {
  return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'
}

export function englishVoices(): SpeechSynthesisVoice[] {
  if (!voices.length) refresh()
  return voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('en') && !NOVELTY.test(v.name))
}

export function voiceScore(v: SpeechSynthesisVoice, accent: Accent): number {
  let s = 0
  const lang = v.lang.replace('_', '-')
  if (lang === accent) s += 40
  else if (lang.startsWith('en-')) s += 10
  if (QUALITY.test(v.name)) s += 30
  if (GOOD.test(v.name)) s += 20
  if (/compact/i.test(v.name)) s -= 25
  if (v.localService) s += 3 // works offline
  return s
}

export function rankedVoices(accent: Accent): SpeechSynthesisVoice[] {
  return englishVoices().slice().sort((a, b) => voiceScore(b, accent) - voiceScore(a, accent))
}

export function pickVoice(accent: Accent, preferredURI?: string): SpeechSynthesisVoice | undefined {
  const list = englishVoices()
  if (preferredURI) {
    const chosen = list.find((v) => v.voiceURI === preferredURI)
    if (chosen) return chosen
  }
  return rankedVoices(accent)[0]
}

export function hasEnglishVoice(): boolean {
  return englishVoices().length > 0
}

export interface SpeakOptions { accent: Accent; rate: number; voiceURI?: string; onEnd?: () => void }

export function speak(text: string, opts: SpeakOptions) {
  if (!speechSupported() || !text) { opts.onEnd?.(); return }
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const v = pickVoice(opts.accent, opts.voiceURI)
  if (v) u.voice = v
  u.lang = v?.lang ?? opts.accent
  u.rate = opts.rate
  u.pitch = 1
  u.onend = () => opts.onEnd?.()
  u.onerror = () => opts.onEnd?.()
  speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (speechSupported()) speechSynthesis.cancel()
}
