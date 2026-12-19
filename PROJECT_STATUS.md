# Project Status — v0.3.0 (2026-12-18)

## Option shuffle fix (2026-12-19)
- Removed the retry/fallback that excluded the authored first option from the first displayed position. All positions are now possible with the existing Fisher–Yates shuffle; content and answer keys are unchanged.
- Fixed-seed tests cover every correct-answer position for 2, 3 and 4 options, preserving the option set and authored order in storage. All three cases fail against the previous implementation.
- `npm run check`: 43 tests passed; typecheck and production build passed.
- `npm run e2e`: the standard browser could not be installed (download HTTP 403). All eight tests passed using Chromium 158 with a temporary local Playwright executable-path override; no repository configuration or dependency changes.

## v0.3.0 (Codex patches, reviewed)
- Merged: Playwright E2E suite (8 checks, desktop + iPhone 13; deploy now waits for it), 48 grammar + 30 listening items, code-splitting (main chunk 738 kB → 447 kB, gzip 230 → 144 kB).
- Fixed a race in the E2E restore test (waited for the profiles screen).
- **Not merged**: Codex vocabulary expansion (180 words). Every new word was an adjective, sentences were templated ("Can drew a big garden…"), and 110 of 180 comprehension checks only asked for a person's name. Needs rewriting before it is merged.

## v0.2.1 fixes
- **Stuck "Continue"**: when the last remaining step was answered wrong, it was re-queued as the same object, so the screen never changed. Re-queued steps are now new objects; saving errors can no longer block a session.
- **9 more comprehension checks** pointed at the wrong sentence (friend, rarely, undermine, feasible, pervasive, alleviate, resilient, equivocal, cogent). A test now compares each question with every example sentence.


## v0.2.0 changes
- **Voice**: speech now ranks installed voices (Premium/Enhanced/known natural voices first, novelty and compact voices last) and Settings has a voice picker. Quality still depends on the voices installed on the device.
- **Tap-to-translate**: every vocabulary example and story paragraph has a Turkish translation behind a small "Türkçesi" chip. In questions it appears only in the feedback, after answering. Can be turned off in Settings.
- **Question fixes**: 14 comprehension checks were asked about the wrong example sentence (e.g. "borrow"); checks now carry an `ex` index. A C2 error-correction item with a debatable answer was replaced. Distractors can no longer share a Turkish meaning with the answer (e.g. busy/crowded). "Bilmiyorum" no longer shows "Tam değil".
- **Updates**: installed apps check for a new version whenever they return to the foreground (iOS resumes instead of reloading), plus hourly.


## Verified
- Added eight grammar and five listening items per level, bringing the totals to 80 and 48 respectively.
- `npm run typecheck` clean (TS strict + noUncheckedIndexedAccess).
- `npm test`: 41 unit/integration tests pass (engine, content validation, profile isolation, FSRS reviews, custom words, backup round-trip).
- `npm run build`: production build + service worker (74 precached files).
- Headless Chrome smoke run (390×844 and 1366×900): onboarding → Today → learning loop (40 steps) → all main screens, no console errors.
- Run `npx playwright install chromium` then `npm run e2e` for the production preview suite. All eight checks passed on Chromium with desktop and iPhone 13 viewports.

## Works, with limits (honest list)
- The content packs remain a starter collection. Reading, stories and scenarios still need more material.
- **Placement**: item difficulties are author-assigned CEFR levels, not statistically calibrated. Treat results as a starting point.
- **Listening** uses the device's speech synthesis; quality depends on installed voices (best on iOS/macOS). No recorded audio.
- **Reminders**: setting stored and permission requested, but no scheduled notifications are sent (needs push server).
- **Story Mode / Simulator** use fixed authored content; they do not yet generate stories from *your* word list.
- **Sync** between devices: not implemented; use Backup/Restore (JSON) to move data.
- Self-rated flashcards don't feed Word DNA (by design).

## Baseline before the loading changes
- Main JS chunk ~720 kB (gzip ~223 kB). Fine offline, slower first load on mobile networks.
- Not yet tested on a physical iPhone/iPad.

## Startup and offline loading

The entry fell from 738.74 kB (230.74 gzip) to 446.97 kB (143.56 gzip). The service worker includes all 51 JavaScript assets. All eight Playwright journeys passed against the production preview.

## Personal examples (unreleased)

Personal examples without a matching whole target and context are skipped in study. JSON word lists retain the original examples. Common regular inflections and exact pack examples are supported. Other irregular forms may be skipped. Spreadsheet-like text in CSV exports gets a leading apostrophe, which can remain visible on reimport.
