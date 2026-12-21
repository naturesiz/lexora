import { create } from 'zustand'

/**
 * Central UI state (zustand). Persistent learning data lives in IndexedDB (Dexie) and is read
 * with live queries (state/hooks.ts) — this store only holds session-level UI state.
 */

const ACTIVE_KEY = 'lexora.activeProfile'

export interface Toast { id: number; text: string; action?: { label: string; run: () => void }; ttl?: number }

interface AppState {
  activeProfileId: string | null
  toasts: Toast[]
  /** Settings lie over the current screen, so a lesson underneath keeps its step. */
  settingsOpen: boolean
  openSettings: (open: boolean) => void
  setActiveProfile: (id: string | null) => void
  toast: (text: string, action?: Toast['action'], ttl?: number) => void
  dismissToast: (id: number) => void
}

function readActive(): string | null {
  try { return localStorage.getItem(ACTIVE_KEY) } catch { return null }
}

let toastSeq = 0

export const useApp = create<AppState>((set, get) => ({
  activeProfileId: readActive(),
  toasts: [],
  settingsOpen: false,
  openSettings: (settingsOpen) => set({ settingsOpen }),
  setActiveProfile: (id) => {
    try { if (id) localStorage.setItem(ACTIVE_KEY, id); else localStorage.removeItem(ACTIVE_KEY) } catch { /* private mode */ }
    set({ activeProfileId: id })
  },
  toast: (text, action, ttl = 3200) => {
    const id = ++toastSeq
    set({ toasts: [...get().toasts, { id, text, action, ttl }] })
    if (ttl > 0) setTimeout(() => get().dismissToast(id), ttl)
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}))
