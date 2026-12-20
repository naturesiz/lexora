import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useMemo } from 'react'
import { db } from '../db/db'
import type { Word } from '../content/schema'
import { allWordsFor } from '../db/repo'
import type { Profile, WordState } from '../db/types'
import { makeT, type TFn } from '../i18n'

/** Undefined while loading, null if signed out or the selected record is gone. */
export const ProfileContext = createContext<Profile | null | undefined>(undefined)

export function useActiveProfile() {
  return useContext(ProfileContext)
}

/** Only call inside routes guarded by RequireProfile. */
export function useProfile(): Profile {
  const p = useActiveProfile()
  if (!p) throw new Error('useProfile used without an active profile')
  return p
}

export function useT(): TFn {
  const lang = useLang()
  return useMemo(() => makeT(lang), [lang])
}

export function useLang(): 'tr' | 'en' {
  return profileLanguage(useActiveProfile())
}

export function profileLanguage(p: Profile | null | undefined) {
  return p?.settings.uiLang ?? (navigator.language?.startsWith('tr') ? 'tr' : 'en')
}

/** All words available to the profile (content packs + custom words). */
export function useWords(profileId: string): { words: Word[]; byId: Map<string, Word> } | undefined {
  const words = useLiveQuery(() => allWordsFor(profileId), [profileId])
  return useMemo(() => words ? { words, byId: new Map(words.map((w) => [w.id, w])) } : undefined, [words])
}

export function useWordStates(profileId: string): Map<string, WordState> | undefined {
  const rows = useLiveQuery(() => db.wordStates.where('profileId').equals(profileId).toArray(), [profileId])
  return useMemo(() => (rows ? new Map(rows.map((r) => [r.wordId, r])) : undefined), [rows])
}
