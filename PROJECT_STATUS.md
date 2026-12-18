# Project Status — v0.1.0 (2026-12-18)

## Verified
- `npm run typecheck` clean (TS strict + noUncheckedIndexedAccess).
- `npm test`: 33 unit/integration tests pass (engine, content validation, profile isolation, FSRS reviews, custom words, backup round-trip).
- `npm run build`: production build + service worker (39 precached files).
- Headless Chrome smoke run (390×844 and 1366×900): onboarding → Today → learning loop (40 steps) → all main screens, no console errors.

## Works, with limits (honest list)
- **Content is a seed set**: 120 words (20/level), 32 grammar items, 6 passages, 18 listening items, 2 stories, 2 scenarios. Enough to use and test every feature, not enough for long-term study.
- **Placement**: item difficulties are author-assigned CEFR levels, not statistically calibrated. Treat results as a starting point.
- **Listening** uses the device's speech synthesis; quality depends on installed voices (best on iOS/macOS). No recorded audio.
- **Reminders**: setting stored and permission requested, but no scheduled notifications are sent (needs push server).
- **Story Mode / Simulator** use fixed authored content; they do not yet generate stories from *your* word list.
- **Sync** between devices: not implemented; use Backup/Restore (JSON) to move data.
- Self-rated flashcards don't feed Word DNA (by design).

## Known issues
- Main JS chunk ~720 kB (gzip ~223 kB). Fine offline, slower first load on mobile networks.
- No E2E test suite in the repo yet (smoke script was run ad hoc).
- Not yet tested on a physical iPhone/iPad.
