import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Produce one immutable second build shared by all viewport workers.
export default function prepareUpdate() {
  const dir = mkdtempSync(join(tmpdir(), 'lexora-update-'))
  const build = process.env.GITHUB_SHA?.startsWith('abcdef0') ? 'fedcba9' : 'abcdef0'
  const cleanup = () => rmSync(dir, { recursive: true, force: true })
  try {
    execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', dir], {
      env: { ...process.env, GITHUB_SHA: build }, stdio: 'pipe',
    })
    process.env.LEXORA_NEXT_DIST = dir
    process.env.LEXORA_NEXT_BUILD = build
    return cleanup
  } catch (error) {
    cleanup()
    throw error
  }
}
