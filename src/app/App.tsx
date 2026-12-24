import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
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
import { ProfilesScreen } from '../features/profiles/ProfilesScreen'

const OnboardingScreen = lazy(() => import('../features/profiles/OnboardingScreen').then(m => ({ default: m.OnboardingScreen })))
const WelcomeScreen = lazy(() => import('../features/profiles/WelcomeScreen').then(m => ({ default: m.WelcomeScreen })))
const TodayScreen = lazy(() => import('../features/today/TodayScreen').then(m => ({ default: m.TodayScreen })))
const LearnScreen = lazy(() => import('../features/learn/LearnScreen').then(m => ({ default: m.LearnScreen })))
const NatureWriting = lazy(() => import('../features/learn/NatureWriting'))
const LearnSession = lazy(() => import('../features/learn/LearnSession').then(m => ({ default: m.LearnSession })))
const ReviewSession = lazy(() => import('../features/learn/ReviewSession').then(m => ({ default: m.ReviewSession })))
const PlacementSession = lazy(() => import('../features/placement/PlacementSession').then(m => ({ default: m.PlacementSession })))
const QuizSession = lazy(() => import('../features/practice/QuizSession').then(m => ({ default: m.QuizSession })))

// Secondary screens are code-split to keep first load fast.
const LastingScreen = lazy(() => import('../features/lasting/LastingScreen'))
const LastingSession = lazy(() => import('../features/lasting/LastingSession'))
const PracticeScreen = lazy(() => import('../features/practice/PracticeScreen'))
const MistakeLab = lazy(() => import('../features/practice/MistakeLab'))
const RadarScreen = lazy(() => import('../features/practice/RadarScreen'))
const KnowledgeMapScreen = lazy(() => import('../features/practice/KnowledgeMapScreen'))
const ExamScreen = lazy(() => import('../features/practice/ExamScreen'))
const StoriesScreen = lazy(() => import('../features/practice/StoriesScreen'))
const SimulatorScreen = lazy(() => import('../features/practice/SimulatorScreen'))
const ProgressScreen = lazy(() => import('../features/progress/ProgressScreen'))
const WordsScreen = lazy(() => import('../features/words/WordsScreen'))
const WordScreen = lazy(() => import('../features/words/WordScreen'))
const SettingsScreen = lazy(() => import('../features/settings/SettingsScreen'))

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
  return (
    <ErrorBoundary>
      <ActiveProfile>
        <HashRouter>
          <PwaPrompt />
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
                <Route element={<Shell />}>
                  <Route index element={<TodayScreen />} />
                  <Route path="/learn" element={<LearnScreen />} />
                  <Route path="/lasting" element={<LastingScreen />} />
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
