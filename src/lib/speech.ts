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
const QUALITY = /(enhanced|neural|natural|wavenet|studio)/i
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
  // Apple often exposes the quality tier only in the identifier.
  const id = v.name + ' ' + v.voiceURI
  const quality = /premium/i.test(id) ? 80 : QUALITY.test(id) ? 60 : /compact/i.test(id) ? -35 : 0
  const match = v.lang.replace('_', '-').toLowerCase() === accent.toLowerCase()
  return quality + (match ? 140 : 0) + (GOOD.test(v.name) ? 10 : 0) + (v.localService ? 200 : 0)
}

export function rankedVoices(accent: Accent): SpeechSynthesisVoice[] {
  return englishVoices().filter(v => globalThis.navigator?.onLine !== false || v.localService).sort((a, b) => voiceScore(b, accent) - voiceScore(a, accent))
}

export function pickVoice(accent: Accent, preferredURI?: string): SpeechSynthesisVoice | undefined {
  const list = rankedVoices(accent)
  if (preferredURI) {
    const chosen = list.find((v) => v.voiceURI === preferredURI)
    if (chosen) return chosen
  }
  return list[0]
}

export function hasEnglishVoice(): boolean {
  return rankedVoices('en-US').length > 0
}

export type Playback = 'waiting' | 'playing' | 'completed' | 'failed' | 'interrupted'
export interface SpeakOptions { accent: Accent; rate: number; voiceURI?: string; onState?: (state: Playback) => void }

let cancelActive: (() => void) | undefined

export function speak(text: string, opts: SpeakOptions) {
  stopSpeaking()
  const sentence = text.replace(/[{}]/g, '').replace(/\s+/g, ' ').trim()
  if (!speechSupported() || !sentence) { opts.onState?.('failed'); return }
  let timer: ReturnType<typeof setTimeout>
  let active = true
  let started = false
  const finish = (state: Playback) => {
    if (!active) return
    active = false
    clearTimeout(timer)
    cancelActive = undefined
    opts.onState?.(state)
  }
  cancelActive = () => finish('interrupted')
  const timeout = () => {
    if (!active) return
    finish('failed')
    speechSynthesis.cancel()
  }
  try {
    refresh()
    const v = pickVoice(opts.accent, opts.voiceURI)
    if (!v) { finish('failed'); return }
    const u = new SpeechSynthesisUtterance(sentence)
    u.voice = v
    u.lang = v.lang
    u.rate = opts.rate
    u.pitch = 1
    u.onstart = () => {
      if (!active) return
      started = true
      clearTimeout(timer)
      timer = setTimeout(timeout, 15000 + sentence.length * 250 / opts.rate)
      opts.onState?.('playing')
    }
    u.onend = () => finish(started ? 'completed' : 'failed')
    u.onerror = event => {
      if (!active) return
      const local = rankedVoices(opts.accent).find(candidate => candidate.localService)
      if (!v.localService && local && ['network', 'voice-unavailable', 'synthesis-failed'].includes(event.error)) {
        active = false
        clearTimeout(timer)
        cancelActive = undefined
        speak(text, { ...opts, voiceURI: local.voiceURI })
      } else finish(['canceled', 'interrupted'].includes(event.error) ? 'interrupted' : 'failed')
    }
    opts.onState?.('waiting')
    timer = setTimeout(timeout, 6000)
    speechSynthesis.speak(u)
  } catch {
    finish('failed')
  }
}

export function stopSpeaking() {
  cancelActive?.()
  if (speechSupported()) speechSynthesis.cancel()
}
