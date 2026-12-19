import type { Word } from '../../content/schema'
import { db } from '../../db/db'

/** Export the learner's original text, even if the study view omits an example. */
export async function wordsToJson(profileId: string, list: Word[]): Promise<string> {
  const rows = await db.customWords.where('profileId').equals(profileId).toArray()
  const originals = new Map(rows.map(w => [w.id, w.examples]))
  return JSON.stringify(list.map(w => ({ ...w, examples: originals.get(w.id) ?? w.examples })), null, 2)
}
