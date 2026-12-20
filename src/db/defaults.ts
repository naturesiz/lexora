import type { Profile, ProfileSettings, WordState } from './types'
import { emptyDna } from '../engine/dna'

export const PROFILE_COLORS = ['#3B6FD8', '#2F8F5B', '#C2410C', '#8A5CD1', '#0E7490', '#B45309', '#BE185D', '#4B5563']

export const NO_DUE = 8.64e15 // max Date ms — "never due" sentinel for indexing

export function defaultSettings(uiLang: 'tr' | 'en' = 'tr'): ProfileSettings {
  return {
    uiLang,
    accent: 'en-GB',
    dailyMinutes: 15,
    newWordsPerDay: 3, // retained for v1 interchange
    learningMode: 'adaptive',
    theme: 'system',
    fontScale: 1,
    speechRate: 0.95,
    voiceURI: '',
    showTranslations: true,
    autoPlayAudio: true,
    reminders: false,
    focusCategories: [],
    reduceMotion: false,
  }
}

export function newProfile(id: string, name: string, color: string, settings?: Partial<ProfileSettings>): Profile {
  const now = Date.now()
  return {
    id, name: name.trim(), color, createdAt: now, updatedAt: now,
    level: { overall: null, vocabulary: null, grammar: null, reading: null, listening: null },
    placementAt: null,
    settings: { ...defaultSettings(), ...settings },
  }
}

export function newWordState(profileId: string, wordId: string): WordState {
  return {
    profileId, wordId, status: 'new', stage: 0, card: null, due: NO_DUE, dna: emptyDna(),
    favorite: false, introducedAt: null, updatedAt: Date.now(),
  }
}
