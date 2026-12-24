import Dexie from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import type { QuestionKind } from '../../db/types'
import { knownMarks, textHistory, type Mark } from '../../engine/storyRecall'
import { useProfile, useWordStates } from '../../state/hooks'

const KINDS: QuestionKind[] = ['reading', 'scenario', 'cloze-context']

/** When this profile last used each story and dialogue. */
export function useTextHistory(profileId: string) {
  return useLiveQuery(async () => textHistory((await Promise.all(KINDS.map(kind =>
    db.attempts.where('[profileId+kind+at]').between([profileId, kind, Dexie.minKey], [profileId, kind, Dexie.maxKey]).toArray(),
  ))).flat()), [profileId])
}

/** The marks of a text whose words this learner has studied. */
export function useKnownMarks(marks: Mark[]) {
  const states = useWordStates(useProfile().id)
  return states && knownMarks(marks, states)
}
