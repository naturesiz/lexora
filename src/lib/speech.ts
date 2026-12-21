/**
 * Pronunciation. Built-in content plays its recording (see recordings.ts). The Web Speech API reads the
 * learner's own words, takes over when a recording cannot play, and is used when a device voice is chosen.
 *
 * Why voices sounded robotic: iOS/macOS expose ~40 "novelty" voices (Albert, Zarvox, Bad News…) and low-quality
 * "compact" voices, and the first en-US voice in the list is often a novelty one. We rank voices instead:
 * user choice > Premium/Enhanced/Neural/Natural > known natural voices > others, and never pick novelty voices.
 */
import { stopEffects } from './effectPlayback'
import { spokenText } from '../content/spoken'
import { hasRecording, playRecording } from './recordings'
import type { Accent } from '../db/types'


const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|fred|good news|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley)\b/i
const QUALITY = /(enhanced|neural|natural|wavenet|studio)/i
// Voices that sound natural on common platforms (Apple, Google, Microsoft)
const GOOD = /^(ava|samantha|allison|susan|zoe|evan|nathan|tom|joelle|noelle|daniel|serena|kate|oliver|arthur|martha|stephanie|jamie|google (us|uk) english|microsoft (aria|jenny|guy|sonia|libby|ryan|ava|andrew|emma|brian))/i

export function speechSupported(): boolean {
  return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'
}

export function englishVoices(): SpeechSynthesisVoice[] {
  const voices = typeof speechSynthesis === 'undefined' ? [] : speechSynthesis.getVoices()
  return voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('en') && !NOVELTY.test(v.name))
}

export function voiceTier(v: SpeechSynthesisVoice) {
  const id = v.name + ' ' + v.voiceURI
  if (/premium/i.test(id)) return 'premium'
  if (/enhanced/i.test(id)) return 'enhanced'
  if (/compact/i.test(id)) return 'compact'
  return QUALITY.test(id) ? 'neural' : 'standard'
}

export function voiceScore(v: SpeechSynthesisVoice, accent: Accent): number {
  // Prefer an installed voice. Keep the requested variety and favour quality
  // metadata over the order returned by the browser or the voice's name.
  const quality = { premium: 100, enhanced: 80, neural: 70, standard: 0, compact: -40 }[voiceTier(v)]
  const tag = v.lang.replaceAll('_', '-').toLowerCase()
  const match = tag === accent.toLowerCase() || tag.startsWith(accent.toLowerCase() + '-')
  return quality + (match ? 160 : 0) + (GOOD.test(v.name) ? 10 : 0) + (v.localService ? 400 : 0)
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
export interface SpeakOptions { accent: Accent; rate: number; voiceURI?: string; preview?: boolean; onState?: (state: Playback) => void }

let cancelActive: (() => void) | undefined

export function speak(text: string, opts: SpeakOptions) {
  stopEffects()
  stopSpeaking()
  const sentence = spokenText(text)
  // A chosen device voice wins while it is installed. A preview must play exactly the voice it names.
  const device = !!opts.voiceURI && (opts.preview || rankedVoices(opts.accent).some(v => v.voiceURI === opts.voiceURI))
  if (device || !hasRecording(sentence)) { speakOnDevice(sentence, opts); return }
  cancelActive = playRecording(sentence, opts.accent, opts.rate, state => {
    if (state === 'waiting' || state === 'playing') { opts.onState?.(state); return }
    cancelActive = undefined
    if (state === 'failed' && !opts.preview) speakOnDevice(sentence, opts)
    else opts.onState?.(state)
  })
}

function speakOnDevice(sentence: string, opts: SpeakOptions) {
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
    const v = pickVoice(opts.accent, opts.voiceURI)
    if (!v || (opts.preview && opts.voiceURI && v.voiceURI !== opts.voiceURI)) { finish('failed'); return }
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
      if (!opts.preview && !v.localService && local && ['network', 'voice-unavailable', 'synthesis-failed'].includes(event.error)) {
        active = false
        clearTimeout(timer)
        cancelActive = undefined
        speakOnDevice(sentence, { ...opts, voiceURI: local.voiceURI })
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
