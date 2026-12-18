/**
 * Pronunciation via the Web Speech API (free, on-device on iOS/macOS/Windows/Android).
 * Voices load asynchronously on some browsers, so we cache and refresh them.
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

export function speechSupported(): boolean {
  return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'
}

export function pickVoice(accent: Accent): SpeechSynthesisVoice | undefined {
  if (!voices.length) refresh()
  const exact = voices.filter((v) => v.lang.replace('_', '-') === accent)
  const preferred = exact.find((v) => /premium|enhanced|natural|neural/i.test(v.name)) ?? exact.find((v) => v.localService) ?? exact[0]
  return preferred ?? voices.find((v) => v.lang.toLowerCase().startsWith('en'))
}

export function hasEnglishVoice(): boolean {
  if (!voices.length) refresh()
  return voices.some((v) => v.lang.toLowerCase().startsWith('en'))
}

export interface SpeakOptions { accent: Accent; rate: number; onEnd?: () => void }

export function speak(text: string, opts: SpeakOptions) {
  if (!speechSupported() || !text) { opts.onEnd?.(); return }
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const v = pickVoice(opts.accent)
  if (v) u.voice = v
  u.lang = v?.lang ?? opts.accent
  u.rate = opts.rate
  u.onend = () => opts.onEnd?.()
  u.onerror = () => opts.onEnd?.()
  speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (speechSupported()) speechSynthesis.cancel()
}
