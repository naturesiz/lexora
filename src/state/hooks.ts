import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useMemo } from 'react'
import { db } from '../db/db'
import { content } from '../content'
import type { Word } from '../content/schema'
import { customToWord } from '../db/repo'
import type { Profile, WordState } from '../db/types'
import { makeT, type TFn } from '../i18n'
import { useApp } from './app'
import { dateKey } from '../lib/date'

export function useActiveProfile(): Profile | null | undefined {
  const id = useApp((s) => s.activeProfileId)
  return useLiveQuery(async () => (id ? (await db.profiles.get(id)) ?? null : null), [id])
}

/** Returns the active profile; only call inside routes guarded by <RequireProfile>. */
export const ProfileContext = createContext<Profile | null>(null)

/** Returns the active profile; only call inside routes guarded by <RequireProfile> (which provides it). */
export function useProfile(): Profile {
  const p = useContext(ProfileContext)
  if (!p) throw new Error('useProfile used without an active profile')
  return p
}

export function useT(): TFn {
  const p = useActiveProfile()
  const lang = p?.settings.uiLang ?? (navigator.language?.startsWith('tr') ? 'tr' : 'en')
  return useMemo(() => makeT(lang), [lang])
}

export function useLang(): 'tr' | 'en' {
  const p = useActiveProfile()
  return p?.settings.uiLang ?? (navigator.language?.startsWith('tr') ? 'tr' : 'en')
}

/** All words available to the profile (content packs + custom words). */
export function useWords(profileId: string): { words: Word[]; byId: Map<string, Word> } | undefined {
  const custom = useLiveQuery(() => db.customWords.where('profileId').equals(profileId).toArray(), [profileId])
  return useMemo(() => {
    if (!custom) return undefined
    const words = [...content.words, ...custom.map(customToWord)]
    return { words, byId: new Map(words.map((w) => [w.id, w])) }
  }, [custom])
}

export function useWordStates(profileId: string): Map<string, WordState> | undefined {
  const rows = useLiveQuery(() => db.wordStates.where('profileId').equals(profileId).toArray(), [profileId])
  return useMemo(() => (rows ? new Map(rows.map((r) => [r.wordId, r])) : undefined), [rows])
}

export function useTodayStat(profileId: string) {
  const key = dateKey()
  return useLiveQuery(() => db.dailyStats.get([profileId, key]), [profileId, key])
}
