/**
 * Recorded pronunciation. Every word, example, listening text and story of the content packs ships as an
 * MP3 in `public/audio`, so a word sounds the same on every device. The files stay out of the app's
 * precache (they are larger than the app) and are kept in a cache of their own for offline lessons.
 */
import { create } from 'zustand'
import keys from '../content/audioIndex.json'
import { audioKey } from '../content/spoken'
import type { Accent } from '../db/types'
import type { Playback } from './speech'

export const RECORDED_VOICE = {
  'en-GB': { id: 'emma', name: 'Emma' },
  'en-US': { id: 'bella', name: 'Bella' },
} as const satisfies Record<Accent, { id: string; name: string }>

const CACHE = 'lexora-audio'
const known = new Set(keys)
const SILENCE = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='

export const hasRecording = (text: string) => known.has(audioKey(text))

function clipUrl(key: string, accent: Accent) {
  return new URL(`${import.meta.env.BASE_URL}audio/${RECORDED_VOICE[accent].id}/${key}.mp3`, document.baseURI).href
}

/** Private windows can refuse a cache. Playback then streams from the network. */
async function openCache() {
  try { return await caches.open(CACHE) } catch { return undefined }
}

async function fetchClip(url: string, signal: AbortSignal) {
  // Offline, go straight to the device voice instead of waiting for a request that cannot succeed.
  if (!navigator.onLine) throw new Error('Offline')
  const response = await fetch(url, { signal })
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) throw new Error('No recording: ' + url)
  return response
}

async function loadClip(url: string, signal: AbortSignal) {
  const cache = await openCache()
  const stored = await cache?.match(url)
  if (stored) return stored.blob()
  const response = await fetchClip(url, signal)
  // Not awaited: storing must not delay the sound, and a full disk must not stop it.
  void cache?.put(url, response.clone()).catch(() => {})
  return response.blob()
}

let element: HTMLAudioElement | undefined

/** Plays the recording of a text. Returns a function that stops it. Check `hasRecording` first. */
export function playRecording(text: string, accent: Accent, rate: number, onState: (state: Playback) => void): () => void {
  const audio = element ??= new Audio()
  const abort = new AbortController()
  let active = true
  let source: string | undefined
  const finish = (state: Playback) => {
    if (!active) return
    active = false
    clearTimeout(timer)
    abort.abort()
    audio.onplaying = audio.onended = audio.onerror = audio.onpause = null
    audio.pause()
    if (source) URL.revokeObjectURL(source)
    onState(state)
  }
  let timer = setTimeout(() => finish('failed'), 6000)
  onState('waiting')

  // iPadOS only lets an element play later if it was started inside the tap, before the file has loaded.
  audio.src = SILENCE
  void audio.play().catch(() => {})

  void (async () => {
    const clip = await loadClip(clipUrl(audioKey(text), accent), abort.signal)
    if (!active) return
    source = URL.createObjectURL(clip)
    audio.src = source
    audio.defaultPlaybackRate = audio.playbackRate = rate
    audio.onplaying = () => {
      clearTimeout(timer)
      timer = setTimeout(() => finish('failed'), 15000 + (audio.duration || 30) * 1000 / rate)
      onState('playing')
    }
    audio.onended = () => finish('completed')
    audio.onerror = () => finish('failed')
    await audio.play()
    // A phone call or another app paused it. The pause that comes with a normal end is not an interruption.
    if (active) audio.onpause = () => { if (!audio.ended) finish('interrupted') }
  })().catch(() => finish('failed'))

  return () => finish('interrupted')
}

interface DownloadState { accent?: Accent; ready: number; total: number; running: boolean; failed: boolean }
export const useRecordings = create<DownloadState>(() => ({ ready: 0, total: keys.length, running: false, failed: false }))
const set = useRecordings.setState

async function missingClips(accent: Accent, cache: Cache) {
  const stored = new Set((await cache.keys()).map(request => request.url))
  return keys.map(key => clipUrl(key, accent)).filter(url => !stored.has(url))
}

export async function countRecordings(accent: Accent) {
  const cache = await openCache()
  const missing = cache ? (await missingClips(accent, cache)).length : keys.length
  const state = useRecordings.getState()
  if (state.running && state.accent === accent) return
  set({ accent, ready: keys.length - missing, failed: false })
}

/** Stores every recording of one accent for offline lessons. A later call continues where this one stopped. */
export async function downloadRecordings(accent: Accent, signal: AbortSignal) {
  const state = useRecordings.getState()
  if (signal.aborted || (state.running && state.accent === accent)) return
  const cache = await openCache()
  if (!cache) { set({ accent, ready: 0, failed: true }); return }
  const queue = await missingClips(accent, cache)
  if (signal.aborted) return
  set({ accent, ready: keys.length - queue.length, running: queue.length > 0, failed: false })
  if (!queue.length) return
  const mine = () => !signal.aborted && useRecordings.getState().accent === accent
  let failed = false
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (!failed && mine()) {
      const url = queue.shift()
      if (!url) return
      try {
        await cache.put(url, await fetchClip(url, signal))
        if (mine()) set(s => ({ ready: s.ready + 1 }))
      } catch { failed = true }
    }
  }))
  if (useRecordings.getState().accent !== accent) return
  set({ running: false, failed: failed && !signal.aborted })
  if (failed || signal.aborted) return
  // Sentences that changed leave their old recording behind.
  for (const request of await cache.keys()) {
    if (!known.has(request.url.split('/').pop()?.replace('.mp3', '') ?? '')) await cache.delete(request)
  }
}
