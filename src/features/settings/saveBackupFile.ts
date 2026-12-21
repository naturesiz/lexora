import { backupFileName, exportBackup } from '../../db/backup'
import { markBackedUp } from '../../db/backupRecord'
import { downloadText } from '../../lib/download'

/** Hands the file to the browser. Whether the learner keeps it cannot be known. */
export async function saveBackupFile(profileId?: string) {
  const data = await exportBackup(profileId)
  downloadText(backupFileName(), JSON.stringify(data))
  await markBackedUp(data.profiles.map(p => p.id))
}
