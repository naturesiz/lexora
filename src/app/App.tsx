import { useLiveQuery } from 'dexie-react-hooks'
import { Suspense, useEffect, type ReactNode } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { ProfileContext, useActiveProfile } from '../state/hooks'
import { useApp } from '../state/app'
import { Shell } from './Shell'
import { ErrorBoundary } from './ErrorBoundary'
import { useAppearance } from './useAppearance'
import { useRecordingDownload } from './useRecordingDownload'
import { SettingsPanel } from './SettingsPanel'
import { PwaPrompt } from './PwaPrompt'
import { db, requestPersistentStorage } from '../db/db'
import {
  ExamScreen, KnowledgeMapScreen, LastingScreen, LastingSession, LearnScreen, LearnSession, MistakeLab, NatureWriting,
  OnboardingScreen, PlacementSession, PracticeScreen, ProgressScreen, QuizSession, RadarScreen, ReviewSession,
  SettingsScreen, SimulatorScreen, StoriesScreen, TodayScreen, WeekScreen, WeekSession, WelcomeScreen, WordScreen, WordsScreen, usePreload,
} from './screens'
import { ScrollMemory } from './ScrollMemory'
import { ProfilesScreen } from '../features/profiles/ProfilesScreen'

/** Guards routes that need an active profile; waits for IndexedDB before deciding. */
function RequireProfile() {
  const p = useActiveProfile()
  const setActive = useApp((s) => s.setActiveProfile)
  useEffect(() => { if (p === null) setActive(null) }, [p, setActive])
  if (p === undefined) return null
  if (p === null) return <Navigate to="/profiles" replace />
  return <Outlet key={p.id} />
}

function ActiveProfile({ children }: { children: ReactNode }) {
  const id = useApp(s => s.activeProfileId)
  const selection = useLiveQuery(async () => ({
    id, profile: id ? await db.profiles.get(id) ?? null : null,
  }), [id])
  // A live query can retain its last result while the next profile loads.
  const profile = !id ? null : selection?.id === id ? selection.profile : undefined
  useAppearance(profile)
  useRecordingDownload(profile)
  return <ProfileContext.Provider value={profile}>{children}</ProfileContext.Provider>
}

export function App() {
  useEffect(() => { void requestPersistentStorage() }, [])
  usePreload()
  return (
    <ErrorBoundary>
      <ActiveProfile>
        <HashRouter>
          <PwaPrompt />
          <ScrollMemory />
          <Suspense fallback={null}>
            <Routes>
              <Route path="/profiles" element={<ProfilesScreen />} />
              <Route path="/onboarding" element={<OnboardingScreen />} />
              <Route element={<RequireProfile />}>
                <Route path="/welcome" element={<WelcomeScreen />} />
                <Route path="/placement" element={<PlacementSession />} />
                <Route path="/session/writing" element={<NatureWriting />} />
                <Route path="/session/learn" element={<LearnSession />} />
                <Route path="/session/review" element={<ReviewSession />} />
                <Route path="/session/quiz" element={<QuizSession />} />
                <Route path="/session/lasting" element={<LastingSession />} />
                <Route path="/session/week" element={<WeekSession />} />
                <Route element={<Shell />}>
                  <Route index element={<TodayScreen />} />
                  <Route path="/learn" element={<LearnScreen />} />
                  <Route path="/lasting" element={<LastingScreen />} />
                  <Route path="/week" element={<WeekScreen />} />
                  <Route path="/practice" element={<PracticeScreen />} />
                  <Route path="/practice/mistakes" element={<MistakeLab />} />
                  <Route path="/practice/radar" element={<RadarScreen />} />
                  <Route path="/practice/map" element={<KnowledgeMapScreen />} />
                  <Route path="/practice/exam" element={<ExamScreen />} />
                  <Route path="/practice/stories" element={<StoriesScreen />} />
                  <Route path="/practice/stories/:id" element={<StoriesScreen />} />
                  <Route path="/practice/sim" element={<SimulatorScreen />} />
                  <Route path="/practice/sim/:id" element={<SimulatorScreen />} />
                  <Route path="/progress" element={<ProgressScreen />} />
                  <Route path="/words" element={<WordsScreen />} />
                  <Route path="/words/:id" element={<WordScreen />} />
                  <Route path="/settings" element={<SettingsScreen />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <SettingsPanel />
        </HashRouter>
      </ActiveProfile>
    </ErrorBoundary>
  )
}
