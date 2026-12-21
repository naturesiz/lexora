import { afterEach, expect, it, vi } from 'vitest'
import { pickVoice, speak, stopSpeaking } from './speech'

function setup(online = true) {
  const voice = (name: string, voiceURI: string, localService = true, lang = 'en_US') =>
    ({ name, voiceURI, localService, lang, default: false })
  const list = [voice('Ava', 'compact'), voice('Zarvox', 'premium'), voice('Sam', 'apple.premium.sam'),
    voice('Daniel', 'enhanced', true, 'en-GB'), voice('Natural', 'cloud', false)]
  const play = vi.fn()
  vi.stubGlobal('navigator', { onLine: online })
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
  vi.stubGlobal('speechSynthesis', { getVoices: () => list, cancel: vi.fn(), speak: play })
  return play
}
afterEach(() => { stopSpeaking(); vi.unstubAllGlobals() })

it('recognises quality in Apple identifiers and respects explicit choices', () => {
  setup()
  expect(pickVoice('en-US')?.name).toBe('Sam')
  expect(pickVoice('en-GB')?.name).toBe('Daniel')
  expect(pickVoice('en-US', 'cloud')?.name).toBe('Natural')
  setup(false)
  expect(pickVoice('en-US', 'cloud')?.name).toBe('Sam')
})

it('keeps sentence rhythm and retries a failed online voice locally once', () => {
  const play = setup()
  speak('The {rain} stopped,  so we left.', { accent: 'en-US', rate: 1, voiceURI: 'cloud' })
  expect(play).toHaveBeenCalledTimes(1)
  const u = play.mock.calls[0]?.[0] as SpeechSynthesisUtterance
  expect(u.text).toBe('The rain stopped, so we left.')
  u.onerror?.({ error: 'network' } as SpeechSynthesisErrorEvent)
  expect(play.mock.calls[1]?.[0]).toMatchObject({ voice: { name: 'Sam' } })
})

it('requires playback to start and finish and ignores late cancellation callbacks', () => {
  const play = setup()
  const onState = vi.fn()
  const options = { accent: 'en-US' as const, rate: 1, onState }
  speak('One', options)
  const first = play.mock.calls[0]?.[0] as SpeechSynthesisUtterance
  speak('Two', options)
  first.onend?.({} as SpeechSynthesisEvent)
  const second = play.mock.calls[1]?.[0] as SpeechSynthesisUtterance
  second.onstart?.({} as SpeechSynthesisEvent)
  second.onend?.({} as SpeechSynthesisEvent)
  expect(onState.mock.calls.flat()).toEqual(['waiting', 'interrupted', 'waiting', 'playing', 'completed'])
})

it('reports missing support, no English voices and failed starts without success', () => {
  const onState = vi.fn()
  const options = { accent: 'en-US' as const, rate: 1, onState }
  vi.stubGlobal('speechSynthesis', undefined)
  speak('Missing', options)
  const play = setup()
  vi.stubGlobal('speechSynthesis', { getVoices: () => [], cancel: vi.fn(), speak: play })
  speak('Empty', options)
  expect(play).not.toHaveBeenCalled()
  const retry = setup()
  speak('Try', options)
  const u = retry.mock.calls[0]?.[0] as SpeechSynthesisUtterance
  u.onend?.({} as SpeechSynthesisEvent)
  expect(onState.mock.calls.flat()).toEqual(['failed', 'failed', 'waiting', 'failed'])
})

it('does not select a network-only voice while offline', () => {
  const play = setup(false)
  vi.stubGlobal('speechSynthesis', {
    cancel: vi.fn(), speak: play,
    getVoices: () => [{ name: 'Natural', lang: 'en-US', voiceURI: 'cloud', localService: false }],
  })
  const onState = vi.fn()
  speak('Offline', { accent: 'en-US', rate: 1, onState })
  expect(play).not.toHaveBeenCalled()
  expect(onState).toHaveBeenCalledWith('failed')
})

it('unblocks a stalled engine and rejects a stale finish', () => {
  vi.useFakeTimers()
  try {
    const play = setup()
    const onState = vi.fn()
    speak('Stalled', { accent: 'en-US', rate: 1, onState })
    vi.advanceTimersByTime(6001)
    const u = play.mock.calls[0]?.[0] as SpeechSynthesisUtterance
    u.onend?.({} as SpeechSynthesisEvent)
    expect(onState.mock.calls.flat()).toEqual(['waiting', 'failed'])
  } finally {
    vi.useRealTimers()
  }
})

it('prefers a local enhanced regional variant and refreshes after a voice download', () => {
  setup()
  const list = [{ name: 'Daniel', voiceURI: 'compact', lang: 'en_GB', localService: true }]
  vi.stubGlobal('speechSynthesis', { getVoices: () => list, cancel: vi.fn() })
  expect(pickVoice('en-GB')?.voiceURI).toBe('compact')
  list.push({ name: 'Daniel', voiceURI: 'enhanced', lang: 'en-GB-x-local', localService: true })
  expect(pickVoice('en-GB')?.voiceURI).toBe('enhanced')
  expect(pickVoice('en-GB', 'compact')?.voiceURI).toBe('compact')
})

it('never substitutes another voice during a comparison', () => {
  const play = setup()
  const onState = vi.fn()
  const options = { accent: 'en-US' as const, rate: 1, preview: true, onState }
  speak('Sample', { ...options, voiceURI: 'missing' })
  expect(play).not.toHaveBeenCalled()
  speak('Sample', { ...options, voiceURI: 'cloud' })
  const u = play.mock.calls[0]?.[0] as SpeechSynthesisUtterance
  u.onerror?.({ error: 'network' } as SpeechSynthesisErrorEvent)
  expect(play).toHaveBeenCalledTimes(1)
  expect(onState.mock.calls.flat()).toEqual(['failed', 'waiting', 'failed'])
})
