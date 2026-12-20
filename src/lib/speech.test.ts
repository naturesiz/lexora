import { afterEach, expect, it, vi } from 'vitest'
import { pickVoice, speak } from './speech'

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
afterEach(() => vi.unstubAllGlobals())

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
