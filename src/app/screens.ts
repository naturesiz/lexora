import { createElement, lazy, useEffect, useState, type ComponentType } from 'react'
import { db } from '../db/db'
import { useApp } from '../state/app'

/**
 * A screen in its own chunk. Once loaded it renders directly: after a lazy component has shown its fallback,
 * React holds the content back for about 300 ms, even if the chunk arrived long before.
 */
function screen(load: () => Promise<ComponentType>) {
  let ready: ComponentType | undefined
  const preload = async () => ready = await load()
  const Later = lazy(async () => ({ default: await preload() }))
  // Chosen once, so a mounted screen never changes its type and loses its state.
  const Screen = () => createElement(useState<ComponentType>(() => ready ?? Later)[0])
  return Object.assign(Screen, { preload })
}

export const TodayScreen = screen(() => import('../features/today/TodayScreen').then(m => m.TodayScreen))
export const LearnScreen = screen(() => import('../features/learn/LearnScreen').then(m => m.LearnScreen))
export const LastingScreen = screen(() => import('../features/lasting/LastingScreen').then(m => m.default))
export const PracticeScreen = screen(() => import('../features/practice/PracticeScreen').then(m => m.default))
export const ProgressScreen = screen(() => import('../features/progress/ProgressScreen').then(m => m.default))
export const WordsScreen = screen(() => import('../features/words/WordsScreen').then(m => m.default))
export const WordScreen = screen(() => import('../features/words/WordScreen').then(m => m.default))
export const SettingsScreen = screen(() => import('../features/settings/SettingsScreen').then(m => m.default))
export const OnboardingScreen = screen(() => import('../features/profiles/OnboardingScreen').then(m => m.OnboardingScreen))
export const WelcomeScreen = screen(() => import('../features/profiles/WelcomeScreen').then(m => m.WelcomeScreen))
export const PlacementSession = screen(() => import('../features/placement/PlacementSession').then(m => m.PlacementSession))
export const LearnSession = screen(() => import('../features/learn/LearnSession').then(m => m.LearnSession))
export const ReviewSession = screen(() => import('../features/learn/ReviewSession').then(m => m.ReviewSession))
export const QuizSession = screen(() => import('../features/practice/QuizSession').then(m => m.QuizSession))
export const LastingSession = screen(() => import('../features/lasting/LastingSession').then(m => m.default))
export const NatureWriting = screen(() => import('../features/learn/NatureWriting').then(m => m.default))
export const MistakeLab = screen(() => import('../features/practice/MistakeLab').then(m => m.default))
export const RadarScreen = screen(() => import('../features/practice/RadarScreen').then(m => m.default))
export const KnowledgeMapScreen = screen(() => import('../features/practice/KnowledgeMapScreen').then(m => m.default))
export const ExamScreen = screen(() => import('../features/practice/ExamScreen').then(m => m.default))
export const StoriesScreen = screen(() => import('../features/practice/StoriesScreen').then(m => m.default))
export const SimulatorScreen = screen(() => import('../features/practice/SimulatorScreen').then(m => m.default))

const NEXT = [LearnScreen, LearnSession, ReviewSession, WordsScreen, WordScreen, PracticeScreen, LastingScreen, ProgressScreen, QuizSession]
const SETTLED = 2500
const PAUSE = 120

/** The app almost always opens on Today. Loading it before the first render avoids the delayed fallback above. */
export async function preloadFirst() {
  if (!useApp.getState().activeProfileId || !/^#?\/?$/.test(location.hash)) return
  void db.open().catch(() => { /* The first query reports it. */ })
  await TodayScreen.preload().catch(() => { /* The screen reports it. */ })
}

/** Loads the screens of the tab bar one by one once the first screen has settled, so a tab opens at once. */
export function usePreload() {
  const signedIn = useApp(s => s.activeProfileId != null)
  useEffect(() => {
    if (!signedIn || !import.meta.env.PROD) return
    let i = 0
    const step = () => {
      // Only from the offline copy. On a first visit a release in between could have removed these files from the server.
      if (!navigator.serviceWorker?.controller) return
      void NEXT[i++]?.preload().catch(() => {}).then(() => { timer = setTimeout(step, PAUSE) })
    }
    let timer = setTimeout(step, SETTLED)
    return () => { i = NEXT.length; clearTimeout(timer) }
  }, [signedIn])
}
