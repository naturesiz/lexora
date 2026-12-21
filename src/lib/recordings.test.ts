import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import keys from '../content/audioIndex.json'
import { countRecordings, downloadRecordings, playRecording, useRecordings } from './recordings'
import { speak, stopSpeaking } from './speech'

// One element is shared by the whole module, so the mock lives on the prototype.
const play = vi.fn<(src: string) => Promise<void>>()
let store: Map<string, Response>
let audio: HTMLAudioElement
const device = vi.fn()
const mp3 = () => new Response('sound', { headers: { 'content-type': 'audio/mpeg' } })

beforeEach(() => {
  store = new Map()
  play.mockReset().mockResolvedValue()
  device.mockReset()
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLAudioElement) { audio = this; return play(this.src) })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  URL.createObjectURL = () => 'blob:clip'
  URL.revokeObjectURL = () => {}
  vi.stubGlobal('caches', { open: async () => ({
    match: async (url: string) => store.get(url)?.clone(),
    put: async (url: string, response: Response) => { store.set(url, response) },
    keys: async () => [...store.keys()].map(url => ({ url })),
    delete: async (request: { url: string }) => store.delete(request.url),
  }) })
  vi.stubGlobal('fetch', vi.fn(async () => mp3()))
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
  vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak: device,
    getVoices: () => [{ name: 'Daniel', voiceURI: 'daniel', localService: true, lang: 'en-GB', default: false }] })
})
afterEach(() => { stopSpeaking(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

const clipPlayed = () => vi.waitFor(() => expect(play).toHaveBeenLastCalledWith('blob:clip'))
const options = { accent: 'en-GB' as const, rate: 0.8 }

it('plays the recording of the accent, keeps it and needs no network the second time', async () => {
  const onState = vi.fn()
  speak('{dungeon}', { ...options, onState })
  // The element starts inside the tap, before the file has loaded.
  expect(play).toHaveBeenCalledTimes(1)
  await clipPlayed()
  expect(vi.mocked(fetch).mock.calls[0]?.[0]).toContain('/audio/emma/')
  expect(audio.playbackRate).toBe(0.8)
  audio.onplaying?.(new Event('playing'))
  audio.onended?.(new Event('ended'))
  expect(onState.mock.calls.flat()).toEqual(['waiting', 'playing', 'completed'])
  expect(store.size).toBe(1)
  play.mockClear()
  speak('dungeon', options)
  await clipPlayed()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(device).not.toHaveBeenCalled()
})

it('uses the device voice when the recording cannot load, for own words and when chosen', async () => {
  vi.mocked(fetch).mockRejectedValue(new TypeError('offline'))
  speak('dungeon', options)
  await vi.waitFor(() => expect(device).toHaveBeenCalledTimes(1))
  expect(device.mock.calls[0]?.[0]).toMatchObject({ text: 'dungeon', voice: { voiceURI: 'daniel' } })
  speak('my own word', options)
  expect(device).toHaveBeenCalledTimes(2)
  speak('dungeon', { ...options, voiceURI: 'daniel' })
  expect(device).toHaveBeenCalledTimes(3)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('never lets a page returned in place of a file count as sound', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response('<html>', { headers: { 'content-type': 'text/html' } }))
  const onState = vi.fn()
  playRecording('dungeon', 'en-US', 1, onState)
  await vi.waitFor(() => expect(onState).toHaveBeenLastCalledWith('failed'))
  expect(store.size).toBe(0)
})

it('does not play a recording that arrives after it was stopped', async () => {
  let arrive = (_: Response) => {}
  vi.mocked(fetch).mockReturnValue(new Promise(resolve => { arrive = resolve }))
  const onState = vi.fn()
  speak('dungeon', { ...options, onState })
  await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
  stopSpeaking()
  arrive(mp3())
  await new Promise(resolve => setTimeout(resolve, 10))
  expect(play).not.toHaveBeenCalledWith('blob:clip')
  expect(device).not.toHaveBeenCalled()
  expect(onState.mock.calls.flat()).toEqual(['waiting', 'interrupted'])
})

it('continues an interrupted download, reports it honestly and drops recordings of old sentences', async () => {
  const signal = new AbortController().signal
  let served = 0
  vi.mocked(fetch).mockImplementation(async () => { if (++served > 10) throw new TypeError('offline'); return mp3() })
  await downloadRecordings('en-GB', signal)
  expect(useRecordings.getState()).toMatchObject({ ready: 10, total: keys.length, running: false, failed: true })
  store.set('http://localhost/audio/emma/old.mp3', mp3())
  vi.mocked(fetch).mockClear().mockImplementation(async () => mp3())
  await downloadRecordings('en-GB', signal)
  expect(fetch).toHaveBeenCalledTimes(keys.length - 10)
  expect(useRecordings.getState()).toMatchObject({ ready: keys.length, running: false, failed: false })
  expect(store.size).toBe(keys.length)
  await countRecordings('en-US')
  expect(useRecordings.getState()).toMatchObject({ accent: 'en-US', ready: 0 })
})
