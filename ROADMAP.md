# Roadmap

v0.6.0 includes audit phases 9–13 and personal recall pacing. Validate installed iPad upgrades, speech and retention outcomes before tuning the heuristics.

Phase 11 follow-up — measure long-history cold opens on physical iPads before adding persistent summaries. Check all font variants offline and compare CI build metrics across releases.

v0.5.0 brings Adaptive and Nature, voice selection, honest reminders and task-specific daily progress. Verify speech and database upgrades on physical iPads.

v0.4.0 combines contextual question fixes (E1/E2) and manual update checks (W1). Verify on physical iOS.

K3 — Verify rapid profile switches and language changes on a physical iPad, including returning from the background.

Personal vocabulary uses contextual examples for study. Further work includes feedback for unsupported forms at import.

| Phase | Scope | Status |
|---|---|---|
| 0 | Architecture, tooling, git | ✅ done |
| 1 | PWA infrastructure, design system | ✅ done |
| 2 | Multi-user profiles | ✅ done — profile reset includes levels and progress in one transaction |
| 3 | Flashcards, word bank (663 words) | ✅ done |
| 4 | FSRS + learning algorithm (DNA, score) | ✅ done — retries respect prerequisites and resume includes prior mistakes |
| 5 | Adaptive placement test | Optional upper-band checks and per-skill uncertainty. Independent calibration pending. |
| 6 | Adaptive question engine | ✅ done — all answer positions allowed by Fisher–Yates. Practice and exam targets exclude suspended words |
| 7 | Daily personalised plan | Adaptive budget and target counts aligned with sessions. Nature keeps cumulative review. Compare retention and time burden over multiple weeks. |
| 8 | Progress & analytics | ✅ done — one active interval per completed review |
| 9 | Innovative modules | ✅ first versions (Radar, DNA, Mistake Lab, Stories, Map, Exam, Simulator) |
| 10 | Settings, backup, offline | Backup validation and restore preview added. Verify large files on physical iOS. Reminder scheduling is unavailable. Do not request permission until scheduling works. |
| 11 | Security, tests, optimisation | 🟡 partial — Playwright flows in step 3 run before deployment on Chromium. Physical iOS testing remains open. |
| 12 | Production deployment | Pages deployment configured with build and E2E gates |

D6 — Recheck Workbox’s glob range on upgrades. Remove the override when possible, run npm ci and both npm audit scopes, then verify both builds in the offline transition tests.

W1 — Verify foreground and manual checks on a home-screen iPad with an existing profile. Compare the displayed build, completed lessons and offline reopen before and after acceptance.

Pull requests targeting main have a dedicated verification workflow without deployment permissions.

Cloze follow-up (E1) — review generated distractors with a second editor before expanding the bank.

## Learning quality follow-up
After audit phase 12, check the balance of typed and choice questions across levels and measure delayed recall before adjusting the preference for variety. Review derivative meanings with a bilingual editor. Pair-level matching feedback would require separate evidence for each word.

## Next steps (priority order)
1. **Content** — grow to ~600 words per level (A1–B2 first), 10+ grammar items per topic, 3+ passages and 10+ listening items per level (8 at A1–B2 and 10 at C1–C2). Calibrate placement item difficulty with real answer data. Before expanding the bank, keep JSON compatibility for multiple examples per word.
2. **Deploy (Phase 12)** — static HTTPS host (Cloudflare Pages / Netlify / GitHub Pages). `npm run build` → `dist/`. Test Add to Home Screen on iPhone/iPad.
3. **E2E tests** — Playwright flows: onboarding, learn loop, review, backup round-trip, offline reload. Quota-failure tests now cover learning and placement retry. Check mixed-deployment version handling whenever the worker generator changes.
4. **Bundle size** — entry now 568 kB (v0.30.0). The index of recordings and both interface languages are the next candidates. Monitor the study chunk as vocabulary grows.
5. **FSRS personalisation** — optimise parameters per profile once ≥ 400 reviews exist.
6. **Sync (Supabase)** — auth, `sync/` module, tombstones for deletes, conflict tests. Keep the local restore ownership check when adding remote merges.
7. **AI integration** — optional provider interface: generated examples, mistake explanations, open-ended writing feedback, conversational simulator. Validate all outputs with content schemas.
8. **Speaking** — pronunciation practice with Web Speech recognition (where supported).
9. **Reminders** — real push needs a server (Web Push; iOS 16.4+ for installed PWAs).
10. **Content tooling** — pack validator CLI, CSV→pack converter, pack import from Settings. Custom word files now report skipped rows and commit valid rows atomically.

E2 — Four flagged questions revised. Continue independent editorial review of the remaining bank before expansion.

- Test premium and compact voice selection on physical iPads with and without connectivity.

Phase 9 follow-up — Compare the short and extended versions on the same independently rated learner sample. Report error by skill, adjacent-level agreement and C1/C2 confusion, including those declining extra questions. Audit remaining UK IPA and sense labels before moving any existing items.

Phase 10 follow-up — On a home-screen iPad, check VoiceOver announcements, external keyboard focus, enlarged text and audio interruption while switching apps. Compare installed English voices in airplane mode.

## Recall calibration
Compare delayed recall after Easy versus Good by question type before changing thresholds. Check backgrounding, audio interruptions, offline upgrades and typed responses on physical iPads. No new telemetry.

## Nature · Phase 14 follow-up

On an installed iPad, compare recall without hints after one and seven days, total study time and retry counts. The 75-second planning estimate per new word is inherited and needs measurement. Check Turkish cues, keyboard visibility and resuming the closing rounds. Curated images and phonetic associations are separate follow-up work.

## Phase 15 follow-up

Compare the dungeon, cheap, buy and morning scenes on an installed iPad in portrait and landscape, with and without audio. Check that users can recall the English word after the scene disappears. Review sound cues with Turkish learners before scaling to the proposed 30-word pilot.

## Phase 16 follow-up

Test the Memory scenes dictionary filter, playback, replay and motion settings on an installed iPad after updating offline assets. Compare later unassisted recall against static practice before expanding coverage. Check natural speech and optional effects separately from the silent scene pilot.

## Phase 17 follow-up

On iPad, compare available local voices with the same word and sentence, save one and test offline after reopening. Check speaker and Bluetooth sync on dungeon, spoken interruptions and switching apps. Confirm scene effects do not interfere with listening or recall before changing defaults.

## Phase 18 follow-up

Measure daily review duration as Nature accumulates words. The planner still estimates ten seconds per review. Compare actual typed and choice durations on iPad, aided and unaided recall after one and seven days, and the effect of the bounded history window on large collections before adjusting thresholds.

## Phase 19 follow-up

Check the writing flow with the physical iPad keyboard and Turkish interface. Ask learners to retell a story with a different ending and check how often the targets fit that change naturally. For phase 20, measure delayed unaided recall separately from assisted practice. Keep the writing drafts private.

## Phase 20 follow-up

On a physical iPad, verify that day 1 and day 7 Quick Review results survive offline restart and backup restore. Check the device calendar after time-zone changes. Compare recognition coverage with written coverage before using the results to adjust any learning policy. A comparison of teaching techniques would additionally require logging actual exposure to each technique.

## v0.7.0 device evaluation

Use the same Nature profile on iPad for at least eight calendar dates to include the seventh day after the first lesson. Check voice selection, story writing, offline relaunch and the matched day-one and day-seven counts. Export a backup before upgrading.

## v0.7.1 teaching-first follow-up

On iPad, resume a lesson at spelling with yesterday’s review pending. Check that the first screen shows the word and its memory cue, then explicitly start Quick review. Verify both reset confirmations with a disposable profile. Monitor whether learners still choose cumulative review after completing new words.

## v0.8.0 guided practice follow-up

Validate guided practice on iPad in portrait and landscape, including a resumed B2 session offline. Compare delayed unaided recall and abandonment before extending the situation contrasts beyond B2. Prioritize bespoke illustrations where symbol sequences are ambiguous.

## v0.9.0 follow-up

After 30 delayed answers, compare both scheduling rules on Progress and decide whether to adopt the stricter one. Two-option contrasts and symbol strips for abstract words remain for the ten-word teaching pilot.

## v0.10.0 follow-up

Decide about extending the plans only after trial words have reached the 21 day window. Teaching time per word is not measured yet, so compare the time cost before phase 5. Have the plan texts reviewed by a bilingual editor.

## v0.11.0 follow-up

On iPad, check playback after the first tap, automatic playback on the next question, an offline lesson, the silent switch, Bluetooth and interruption by a call. Ask learners to report odd pronunciations and add a spelling override for those texts in `scripts/audio/make-audio.py`.

## v0.12.0 follow-up

Have a bilingual editor read the new sentences. Extend the winning lesson of the teaching trial to all words only after the 21 day window (phase 5).

## v0.13.0 follow-up

On iPad, check that the backup file can be saved to Files from the installed app. Compare delayed recall of spaced and daily Nature words once both have 7-day results.

## v0.25.0 follow-up

On iPad, check the six tabs at enlarged text size and a full session offline. After ten delayed answers, compare the first-try result with Nature's day-one and day-seven recall before promoting the method.

## v0.32.0 follow-up

Decide whether a running seven-day set replaces the daily new words. Write a second set for each level. On iPad, check a full day offline. Have a bilingual editor read the 42 episodes.
