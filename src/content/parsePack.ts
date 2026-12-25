import { packSchema, type ContentPack } from './schema.ts'

/** Validates one pack and fills in its default values. Runs during the build and in tests, not in the app. */
export function parsePack(path: string, data: unknown): ContentPack {
  const parsed = packSchema.safeParse(data)
  if (parsed.success) return parsed.data
  throw new Error(`${path}: ${parsed.error.issues.slice(0, 3).map(i => `${i.path.join('.')} ${i.message}`).join('; ')}`)
}
