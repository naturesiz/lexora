# Project Status — v0.6.0 (2026-12-20)

## Release overview
Includes PRs #24–31. Placement, listening feedback, adaptive question variety and personal recall timing are updated. Nature retains its daily three words and cumulative checks. Settings shares a single profile subscription. The service worker embeds its build version.

IndexedDB v3 preserves existing attempts and adds indexes. Backups from schema versions 1–3 are accepted. Older builds cannot restore new v3 files. Physical iPadOS testing remains open.

## Phase 11 · v0.6.0
Progress uses bounded chart windows and returns aggregate lifetime answer data. Today counts all fresh words. The dictionary reveals another 300 matches per click. CI reports entry gzip and unique offline bytes and checks every built JavaScript asset against the precache.


## v0.4.0 release baseline
Local verification included 89 tests and 18 Chromium E2E cases. Counts in earlier sections reflect individual changes. The reminders section now explains that no notification scheduler is available.
## Cloze questions (v0.4.0)
- Generated choices include a Turkish meaning cue. The full example translation remains in feedback. A small pool or unsupported form can trigger typed recall.

## Backup validation (v0.3.1)
- Validate the v1 envelope and all seven tables before restore. Settings previews the merge and supports cancellation, including reselecting the same file. Legacy preferences remain optional.

## Option shuffle fix (2026-12-19)
- Removed the retry/fallback that excluded the authored first option from the first displayed position. All positions are now possible with the existing Fisher–Yates shuffle; content and answer keys are unchanged.
- Fixed-seed tests cover every correct-answer position for 2, 3 and 4 options, preserving the option set and authored order in storage. All three cases fail against the previous implementation.
- `npm run check`: 43 tests passed; typecheck and production build passed.
- `npm run e2e`: the standard browser could not be installed (download HTTP 403). All eight tests passed using Chromium 158 with a temporary local Playwright executable-path override; no repository configuration or dependency changes.

## Audit phase 13 · Build dependencies (v0.6.0)
A clean install with the Workbox glob override yielded zero npm audit findings both with and without development dependencies. The same 71 unique files were precached on the local baseline build. Recheck after dependency updates.

## PWA updates (v0.4.0)
- Audit follow-up (v0.6.0). The worker reports the version embedded alongside its own precache manifest. A separate metadata request could previously report a newer deployment while serving older files.
- Settings → About reports the running version and short CI commit, checks for a new worker, and displays its version before activation. Last successful check time is stored on this device when local storage is available.
- The accepting tab reloads after activation on idle screens. Other tabs and active lessons defer reload. Offline startup reuses the installed registration. No cache or learner data is cleared by the update UI.
- Confirm on physical iPadOS after deployment. A tab still running the old update code can require closing and reopening once to adopt this change.

## Session write failures (v0.3.1)
- Reuse the question ID for duplicate deliveries. Save the answer and dependent progress together. A failed write keeps the session open for manual retry. Quiz reviews commit on Continue. Leaving the screen discards a pending retry.

## v0.3.0 (Codex patches, reviewed)
- Merged: Playwright E2E suite (8 checks, desktop + iPhone 13; deploy now waits for it), 48 grammar + 30 listening items, code-splitting (main chunk 738 kB → 447 kB, gzip 230 → 144 kB).
- Fixed a race in the E2E restore test (waited for the profiles screen).
- **Not merged**: Codex vocabulary expansion (180 words). Every new word was an adjective, sentences were templated ("Can drew a big garden…"), and 110 of 180 comprehension checks only asked for a person's name. Needs rewriting before it is merged.

## Audit phase 12 · Learning quality (v0.6.0)
Adaptive review considers a profile’s latest 120 attempts. Practice uses its existing 90-day history. For each word, placement evidence is ignored when choosing a different format. Short vocabulary plans keep their requested size and skill. Progress and Word DNA explain the evidence threshold and matching exclusion in both languages. Corrected early, meticulous, pervasive, esoteric and pernicious examples or translations and reviewed derivatives for family, busy and equivocal.

## Phase 8 · Plan and result checks
- Adaptive reserves whole displayed minutes for placement, due reviews, vocabulary, early reviews and targeted exercises. With a completed placement and 30 due cards, five minutes buys 30 estimated reviews. Actual duration depends on answer speed. Nature keeps its cumulative test.
- Daily exercises count same-skill answers outside placement. A grammar topic uses only its own answers. Reading uses four questions across two passages. A daily Radar session excludes due words.
- Card summaries list self-ratings. Objective reviews use recorded correctness. Exam results use the full question count, including skipped and unreached questions. No historical attempts are rewritten.

## Audit phase 13 · Shared profile (v0.6.0)
Settings, appearance, speech and translated labels share the selected profile. Three local React Profiler runs on Settings measured one profile get per mount and language change, down from nine. These are Dexie method calls, not disk I/O or device timings.

## Learning methods (v0.5.0)
- Adaptive uses FSRS due cards first, then available time and the last 30 vocabulary answers within 30 days. Start at 3. After ten answers the daily suggestion is 1, 2, 3 or 5 based on accuracy thresholds of 65%, 80% and 90%. These are tunable heuristics.
- Nature tests all active earlier Nature words once per local day before up to three new words. A wrong answer receives feedback and the Again rating. The estimate uses ten seconds per review and 75 seconds per new word.
- Research on [retrieval practice](https://pubmed.ncbi.nlm.nih.gov/18276894/) and [distributed practice](https://pubmed.ncbi.nlm.nih.gov/16719566/) motivates the adaptive design. Neither study validates these particular cutoffs.

## Learning order (v0.3.1)
- A failed stage now precedes all later stages of that word. Resumed sessions recover earlier mistakes from the active learner’s history. Both mobile and desktop tests cover a failed listening stage followed by the final retry.

## v0.2.1 fixes
- **Stuck "Continue"**: when the last remaining step was answered wrong, it was re-queued as the same object, so the screen never changed. Re-queued steps are now new objects; saving errors can no longer block a session.
- **9 more comprehension checks** pointed at the wrong sentence (friend, rarely, undermine, feasible, pervasive, alleviate, resilient, equivocal, cogent). A test now compares each question with every example sentence.


## Vocabulary file compatibility (v0.3.1)
- JSON word-list import preserves multiple English examples, categories, IPA, synonyms and antonyms. CSV keeps one example. Import creates personal copies and does not restore pack questions, translations or study history.

## v0.2.0 changes
- **Voice**: speech now ranks installed voices (Premium/Enhanced/known natural voices first, novelty and compact voices last) and Settings has a voice picker. Quality still depends on the voices installed on the device.
- **Tap-to-translate**: every vocabulary example and story paragraph has a Turkish translation behind a small "Türkçesi" chip. In questions it appears only in the feedback, after answering. Can be turned off in Settings.
- **Question fixes**: 14 comprehension checks were asked about the wrong example sentence (e.g. "borrow"); checks now carry an `ex` index. A C2 error-correction item with a debatable answer was replaced. Distractors can no longer share a Turkish meaning with the answer (e.g. busy/crowded). "Bilmiyorum" no longer shows "Tam değil".
- **Updates**: installed apps check for a new version whenever they return to the foreground (iOS resumes instead of reloading), plus hourly.


## Pull request checks (v0.3.1)
- A separate workflow runs lint, type checking, unit tests, production build and Chromium E2E on PRs to main. Local checks do not confirm a hosted Actions run.

## Question evidence (v0.4.0)
- Revised the B1 sushi question, B2 deduction, A1 weather check and C2 reception inference. Item IDs, levels and the first-correct convention are preserved.

## Historical verification before v0.3.1
- Profile reset now commits placement, levels and all learning records together. Tests cover failure of the final write, retained settings and an untouched second profile.
- Added eight grammar and five listening items per level, bringing the totals to 80 and 48 respectively.
- `npm run typecheck` clean (TS strict + noUncheckedIndexedAccess).
- `npm test`: 41 unit/integration tests passed (engine, content validation, profile isolation, FSRS reviews, custom words, backup round-trip).
- `npm run build`: production build + service worker (74 precached files).
- Headless Chrome smoke run (390×844 and 1366×900): onboarding → Today → learning loop (40 steps) → all main screens, no console errors.
- Run `npx playwright install chromium` then `npm run e2e` for the production preview suite. All eight checks passed on Chromium with desktop and iPhone 13 viewports.

## Review duration (v0.3.1)
- Count each completed review interval once. Keep response latency in the attempt and full elapsed time in the review log. Historical aggregates stay unchanged.

## Works, with limits (honest list)
- **Backup ownership** (v0.3.1) — incoming IDs owned by another profile are skipped even when newer. Four collision tests and a same-owner control cover this rule.
- The content packs remain a starter collection. Reading, stories and scenarios still need more material.
- **Placement**: item difficulties are author-assigned CEFR levels, not statistically calibrated. Treat results as a starting point.
- **Listening** plays bundled recordings since v0.11.0 (see Recorded voices). Personal words use the device voice.
- **Reminders**: setting stored and permission requested, but no scheduled notifications are sent (needs push server).
- **Story Mode / Simulator** use fixed authored content; they do not yet generate stories from *your* word list.
- **Sync** between devices: not implemented; use Backup/Restore (JSON) to move data.
- Self-rated flashcards don't feed Word DNA (by design).

## Suspended words (v0.3.1)
- Practice and exam pools exclude paused targets. A cardless word with a prior introduction resumes at its saved stage even in older restores. The current word page only exposes the pause button for scheduled cards.

## Baseline before the loading changes
- Main JS chunk ~720 kB (gzip ~223 kB). Fine offline, slower first load on mobile networks.
- Not yet tested on a physical iPhone/iPad.

## Word imports (v0.3.1)
- Import valid rows in a single transaction and report the rejected record numbers and reasons (nonempty records, excluding the CSV header). A duplicate primary key in the final row was tested to roll back prior inserts.

## Startup and offline loading

The entry fell from 738.74 kB (230.74 gzip) to 446.97 kB (143.56 gzip). The service worker includes all 51 JavaScript assets. All eight Playwright journeys passed against the production preview.

## Personal examples (v0.3.1)

Personal examples without a matching whole target and context are skipped in study. JSON word lists retain the original examples. Common regular inflections and exact pack examples are supported. Other irregular forms may be skipped. Spreadsheet-like text in CSV exports gets a leading apostrophe, which can remain visible on reimport.

## English pronunciation
Automatic playback ranks device voices by accent and quality tier. Settings identifies the automatic choice and online alternatives. Verify audible results on real devices.

## Phase 9 · Placement (v0.6.0)

- The base test still has 20 items. A high but uncertain skill estimate can prompt an optional pair of previously unseen C1/C2 sources. Learners may save without them. Only a completed placement writes levels. Existing profiles are not reclassified.
- Results report the model standard deviation and the levels spanning one standard deviation either side of each estimate. A perfect base run with seed 0 returned C1/C1/B2/B2 for vocabulary, grammar, reading and listening. Correct follow-ups returned C1/C1/C1/C1. This is a synthetic check, not validation against externally rated learners.
- Four independent advanced passages (eight questions), four listening items and two C2 words bring the totals to 10 passages, 52 listening items and 122 words. C2 adjectives now account for 14 of 22 words, down from 14 of 20. The revised C1 inversion exercise keeps its ID. Listening item l-a1-3 cites the order.

## Phase 10 · Accessibility and listening (v0.6.0)

- Profile colours have English and Turkish names. Larger activation areas, wrapping controls, stronger secondary contrast and modal focus handling target the accessibility findings.
- Failed audio supports replay or unscored advancement. Successful playback keeps the normal answer flow, including the scored “I don't know” action.
- Physical iPad audio, VoiceOver and external keyboard testing remain open.

## Personal recall pace · v0.6.0
Question latency counts foreground time until submission. Listening starts after successful playback. Quiz, Radar and Nature reviews can earn Easy for repeated fast, correct, unassisted vocabulary recall. Manual flashcards, first graduation and Nature’s three-word quota stay unchanged.

## Phase 14 · Nature practice (v0.7.0)

Nature interleaves nine steps per new word. The 122 bundled entries select 56 adjective contrasts, 39 sentence reconstructions and 27 phrase completions. A definition prompt covers sparse entries. The final Turkish-to-English round hides optional hints and does not accept one-edit typos. Only a correct final response moves a new Nature word into spaced review. Three new words per day, cumulative review and Adaptive's seven stages remain in place. A local offline touch simulation (820 × 1180) completed all 27 steps with simulated speech. Real iPadOS, retention and lesson duration remain unverified.

## Phase 15 · Memory scenes (v0.7.0)

Four original offline SVG illustrations accompany Nature introductions and dictionary entries. Dungeon, buy and cheap use Turkish sound associations. Morning uses a visual cue only. The new B2 dungeon entry brings the bundled total to 123. Its level is an editorial estimate. Scene controls are absent during scored questions. Check real iPad speech and delayed recall before expanding the pilot.

## Phase 16 · 30-scene pilot (v0.7.0)

Nature introductions and the dictionary now share 30 original scenes covering all 20 A1 words, nine A2 words and dungeon. Filter the dictionary by Memory scenes. Play or replay a silent four-second animation on demand. The English pronunciation control is independent. The profile or system reduced-motion preference keeps static illustrations. No additional scored steps or review changes.

In a Turkish 820 × 1180 touch Chromium simulation, all 30 illustrations decoded during offline playback. Physical iPadOS and delayed recall have not been measured.

## Phase 17 · Voice comparison and scene effects (v0.7.0)

Settings shows voice quality labels when supplied by the speech engine. Compare the saved and candidate voices on the same English sample before applying a selection. Normal speech retains explicit preference and offline fallback. Voice availability and perceived quality still depend on the device.

The 30 animated scenes have a separate opt-in effects button. Silent replay and pronunciation remain separate. In a Turkish 820 × 1180 touch Chromium simulation, dungeon, morning and buy started offline and their Web Audio contexts closed on pronunciation. Actual iPad audio routing and installed voices remain unverified.

## Phase 18 · Nature recall support (v0.7.0)

Nature starts typed recall with a Turkish prompt. Students can request the English definition and then a letter cue when available. The closing learning round stays unaided. Daily reviews return to recognition after a miss and remove hints after corroborated fast typing. The review summary separates correct unaided writing from questions with hint use. Adaptive, FSRS grades, daily quotas and the backup schema remain unchanged.

A local offline Chromium touch simulation at 820 × 1180 used a synthetic profile with three different histories. One unaided written answer, one answer using two hints and one recognition answer gave three correct answers, one independent written recall and one hinted question. Physical iPadOS and retention effects remain unverified.

## Phase 19 · Nature story writing (v0.7.0)

An optional workshop opens from the Nature learning summary or Learn. The 42 bilingual stories span all 123 bundled vocabulary IDs across A1–C2. Each has a comprehension check and a writing prompt. The model disappears while the learner writes. Missing targets and bare lists prompt revision. Once the word check passes, the model returns for comparison. The check recognises headwords and marked example forms, not every possible inflection. It cannot judge grammar, originality or meaning.

Local Chromium touch simulation at 820 × 1180 completed the 27-step family/morning/hungry lesson offline. Verified the missing-word prompt, reopening via Learn in Turkish with an empty draft, bare-list feedback, comparison and translation. Speech was mocked. Physical iPadOS and retention impact remain unverified. Compared with phase 18, the local PWA precache grew from 1457.25 to 1494.52 KiB. The shared registry includes the stories and grew from 39.81 to 49.77 kB gzip.

## Phase 20 · Nature recall after one and seven days (v0.7.0)

Progress reports unassisted correct answers out of written Nature quick reviews on each exact local calendar checkpoint. It lists hints and choice questions separately, and compares words written at both checkpoints. A new optional source marker on attempts prevents older reviews and unrelated quizzes from entering these counts. Backup schema 4 reads versions 1–4.

Verified offline in Chromium touch emulation (820 × 1180) with a synthetic profile, mocked speech and simulated calendar. Day 1 yielded one independent success in two written tests plus a choice. Day 7 yielded three in three. The paired comparison included only the two common written targets and showed one then two independent successes after a Turkish offline reload. These are test fixtures. Physical iPad behavior and actual learning outcomes remain unverified.

## Teaching cards and separate resets (v0.7.1)

Today starts with an available learning block. Nature quick review remains available separately from Today and Learn. New and resumed sessions in both modes present the words and memory links before testing. The 30 illustrated words also show their scenes. Resuming a lesson preserves its saved question checkpoints.

Verified offline with a synthetic Turkish profile in Chromium touch emulation (820 × 1180). With a pending prior-day review and three interrupted spelling prompts, Today presented family, hungry and morning before stage 4. Reload showed the teaching card again. Opening Quick review separately asked about cheap. Physical iPad behavior remains unverified.

Learning and placement resets have separate confirmations. Both keep personal dictionary entries, settings and other profiles. Scope isolation and transaction rollback are covered in the database tests.

## Guided word practice (v0.8.0)

Both learning modes now require rebuilding an example before leaving a new or resumed teaching card. Of the 123 bundled words, 30 have existing animated scenes and 93 have three captioned symbol panels. The 21 B2 words include an extra meaning contrast. For deliberately, two phones show how missing a message differs from consciously ignoring it. These activities do not count as independent recall.

A synthetic Turkish offline session in Chromium touch emulation (715 × 1024, mocked speech) reproduced a 0/12 start with three interrupted B2 words. An incorrect meaning choice blocked progression. After rebuilding the example, the next teaching card appeared. Physical iPadOS behavior and retention effects remain unverified.

## Evidence fixes (v0.9.0)

Adaptive reviews ask for unaided writing first. Guided sentence practice uses four to seven pieces, gives no verdict per tap and checks only the finished sentence. A synonym redirects without an error, and a Turkish ı is read as i. Opening an unfinished word from the dictionary keeps its stage. Profile and word state writes are transactional.

The stricter scheduling rule runs only as a comparison on Progress. FSRS ratings are unchanged. No schema or backup change.

Verified with unit tests and Chromium E2E on desktop and phone sizes. The two concurrent write tests fail against the previous code. Physical iPadOS, two real browser tabs and the effect on retention remain unverified.

## Teaching trial (v0.10.0)

Ten words use a word-specific plan: scene without the word, key idea and pattern, a decision on four situations (a three-step scale for reluctant), sentence building, writing with letters, unaided writing, an unseen sentence and a described situation. Ten similar words keep the standard lesson. Learn starts the trial within the daily limit. Progress counts the first written review per word at 1–6, 7–20 and 21+ days.

Nine new scenes are drawn by `scripts/scenes/draw.mjs`. The precache grew from 1542 to 1614 KiB.

Verified with unit tests and Chromium E2E on desktop and phone sizes. Physical iPadOS, synthesized effect quality and the effect on retention remain unverified. The teaching texts have not been reviewed by a bilingual editor.

## Recorded voices (v0.11.0)

All 498 built-in texts (words, examples, unseen sentences, listening items, story paragraphs, dialogue lines) have a recording in a British voice (Emma) and an American voice (Bella). They are synthesized with Kokoro-82M (Apache-2.0) by `scripts/audio/`, not spoken by a person. The learner heard samples and approved the voices.

Recordings are the default. A device voice chosen earlier in Settings stays in use. Personal words, and any recording that cannot load, use the device voice. The files are not precached: the app stores the selected accent in its own cache in the background, and Settings shows the exact count.

About 6.7 MB per accent. The precache stays at 1624 KiB.

Verified: a test requires a file for every text in both accents, and Chromium E2E plays a real recording offline and falls back to the device voice when the accent is not stored. Not verified: how each word sounds to a person, and playback on physical iPadOS.

## Content and lesson contexts (v0.12.0)

The bank has 303 words: 180 reviewed words from PR #1 joined the 123. Every word outside the teaching trial has four example sentences with Turkish lines. The lesson uses a different sentence for understanding, use, listening and transfer, and reviews pick any of them. The twenty trial words are unchanged until the trial ends.

The longest option was right in 77% of word checks and 70% of reading questions. It is now right in 28% and 35% (chance is 33%), and a test keeps every question set between 20% and 42%.

Corrected the translation of substantial, a wrong synonym of weather and an example of vicarious that asked for the adverb. New B2 words have meaning contrasts. New words have no symbol strip.

All 1,603 texts and the voice sample have recordings in both accents, about 17 MB per accent. Downloading them stays optional and per accent.

The texts have not been reviewed by a bilingual editor. Physical iPad behavior is unverified.

## Durability (v0.13.0)

Today asks for a backup when ten words are learned and the last file from this device is two weeks old, or one week when the browser has not promised to keep the data. Settings shows the date. The app can only know that a file was handed over, not that it was kept.

Progress stores totals of answers older than 35 days in `meta`. With 43,800 answers and a processor slowed four times in Chromium, the first visit took 3.8 s and later visits 0.4 to 0.6 s. A reset or restore changes the number of old answers, and the totals are counted again.

Nature has an optional spaced review (off by default). A word written without help on three days in a row waits for its FSRS date; help or a mistake brings it back daily. In a simulated year with every answer right, day 365 asks 1,092 words with the daily default and 18 with spacing. Schema 6 adds the optional `natureStreak`.

Physical iPad behavior and the effect of spacing on retention remain unverified.

## Settings from every screen (v0.14.0)

Settings open over the current screen, lessons, reviews, tests and stories included, and closing them returns to the same step. Below 900 px there was no way to reach Settings at all; every screen now has a button. During a lesson or test the panel hides profile switching, resets, restore, deletion and updates. A new learning method applies from the next lesson, a new language from the next question. The answer clock stops while the panel is open and the answer still counts as unaided. An exam deadline keeps running.

## Scenes for every word (v0.15.0)

294 of the 303 words have an original four-second scene. The other nine are comparison words of the teaching trial and stay as they are until the trial ends. `scripts/scenes/words.mjs` draws the 255 new scenes from the parts in `kit.mjs`. Captions moved out of the main bundle to `src/i18n/teaching/scenes.*.ts`. The 39 older scenes keep their optional effect; new scenes are silent and show no effect button.

All example sentences and Turkish lines were read again. Two English sentences were replaced and recorded again, and thirteen Turkish lines were reworded. This was not a review by a bilingual editor. The effect of the scenes on recall is not measured.

## More words and sentences (v0.16.0)

The bank has 453 words, about 75 per level: 150 new ones, 25 for each level. Each new word has four example sentences with Turkish lines, a check question, a four-second scene and recordings in both accents. New B2 words have meaning contrasts.

The 283 earlier words outside the teaching trial have six example sentences instead of four. Reviews pick any of them and the word page lists them all; it used to stop at three. The first four are unchanged. The twenty trial words are unchanged. In total there are 2,338 example sentences.

The precache grew from 2652 to 3327 KiB because the scenes are part of it. All 2,920 texts have recordings, about 29 MB per accent, and downloading them stays optional.

The new texts, scenes and recordings have not been reviewed by a bilingual editor. Physical iPad behavior is unverified.

## Stories and dialogues with your words (v0.17.0)

24 stories (four per level) and twelve branching dialogues (two per level) use 273 of the 453 words. They never use a word of the running trial. Every paragraph and line has a Turkish version, and the replies of the new dialogues have Turkish feedback.

Target words are marked in the text. Tapping one shows its meaning under the paragraph instead of leaving the story. After the questions, the learner writes their own studied words into sentences of the text while the text is hidden. The same words are due again one day after reading, 7 days after the first recall and 21 days after the second. The lists put due texts first, then unread ones with the most studied words. Today shows the story that has waited longest.

Recall answers are ordinary practice attempts: they update the word profile like a quiz and do not change the FSRS schedule. The storage schema is unchanged. Dialogue replies are shown in random order.

There are 3,095 recorded texts, about 33 MB per accent. Not verified: physical iPad behavior, review by a bilingual editor, and the effect on retention.

## 603 words (v0.18.0)

The bank has 150 more words, 25 for each level: 603 in total, about 100 per level. Each new word has four example sentences with Turkish lines, a check question, a four-second scene and recordings in both accents. New B2 words have meaning contrasts. In total there are 2,938 example sentences.

The sentence exercise accepts other correct positions for movable parts of the new sentences, such as a time phrase at the start. A test spells every accepted order from the tiles on screen.

The precache grew from 3426 to 4109 KiB because of the scenes. All 3,845 texts have recordings, about 41 MB per accent, and downloading them stays optional.

The trial words are unchanged. Not verified: physical iPad behavior and review by a bilingual editor.

## Six sentences for every word (v0.19.0)

The 300 words added in v0.16.0 and v0.18.0 now have six example sentences, like the earlier ones. The two new sentences show another form, collocation or meaning. The first four are unchanged. Every word outside the teaching trial has at least six sentences, 3,538 in total, each with a Turkish line and recordings in both accents. A test keeps this minimum. There are 4,445 recorded texts, about 46 MB per accent; downloading them stays optional.

The trial words are unchanged. Not verified: physical iPad behavior and review by a bilingual editor.

## Reading (v0.20.0)

There are 40 reading passages instead of 10: at least six per level, where A1 to B2 had one each. The 30 new ones have two questions each, about details, reasons and tone. They do not use the words of the running trial.

Reading practice and the mixed exam offer unread passages of the learner's level first, then unread ones of the neighbouring levels, then the longest unseen. Before, the choice was random and repeated the same text. Listening practice follows the same order.

The placement test draws from the same passages. Not verified: physical iPad behavior and review by a bilingual editor.

## Grammar (v0.21.0)

There are 34 grammar topics instead of 18, and each has eight questions; most had three to five. That makes 272 questions instead of 80. The new topics include the present continuous, can, prepositions of time, future forms, obligation, used to, wish, the causative, contrast linkers and past modals.

Every topic has a short Turkish explanation in the Turkish interface, and the topic list shows Turkish names.

Grammar practice asks questions whose last answer was wrong first, then new ones, then the longest unseen. Before, a mistake stayed at the front even after it was corrected.

The mixed exam and the placement test draw from the same questions. Not verified: physical iPad behavior and review by a bilingual editor.

## Listening (v0.22.0)

There are 124 listening texts instead of 52, at least 20 per level. The 72 new ones are longer (about 22 words at A1, 40 at C1): voice messages, announcements, directions, stories and opinions. They ask for the main point, a detail or what the speaker means but does not say. All have recordings in both voices.

After an answer, the text of the recording stands on its own above the explanation, so it can be read while listening again.

The mixed exam and the placement test draw from the same texts. Not verified: physical iPad behavior and review by a bilingual editor. Nobody has listened to every new recording; their length was checked against the text.

## Real Life Simulator (v0.23.0)

There are 32 dialogues instead of 14, at least five per level. The 18 new ones cover a doctor's visit, a phone call, returning a purchase, a raise, an unfair review, feedback, a negotiation and more. They carry 94 words that no story or dialogue used before, so those words can now be recalled in a text after a day, a week and three weeks.

Every reply has feedback in English and Turkish, and every line has a recording in both voices.

Not verified: physical iPad behavior and review by a bilingual editor. Nobody has listened to every new recording.

## Stories (v0.24.0)

There are 92 stories instead of 68. The 24 new ones have five paragraphs, a Turkish translation of each paragraph, three questions and recordings in both voices. They use the 177 words that no story or dialogue contained, so every word outside the teaching trial now occurs in at least one. A test keeps it that way.

The short stories of the Nature pack still have no marked words, so their words are met but not asked again from the story.

Not verified: physical iPad behavior and review by a bilingual editor. Nobody has listened to every new recording.

## Lasting tab (v0.25.0)

A new main tab teaches up to five chosen words by successive relearning. Day one shows the word, its scene and an optional field for the learner's own link. Then the word is typed from its Turkish meaning and returns until it succeeds without a hint. The same happens 1, 3 and 7 days later, on the last two days inside a sentence. The tab counts first answers on later days and shows the result from ten answers on. Today shows a reminder when words wait.

Words of the teaching trial cannot be added. Nature keeps its three words and daily review. Words started in the tab are not taught again in Learn and do not join the daily Nature review.

Checked with unit tests and Chromium E2E on desktop and iPhone 13 sizes. Not verified: physical iPad behavior and whether the method works better for this learner.

## New words (v0.26.0)

The word bank has 663 words instead of 603: ten new ones at each level from A1 to C2. Each has a definition, a Turkish meaning, six example sentences with translations, a check question, a drawn scene and recordings in both voices. The B2 words also have a contrast pair. Six new stories, one per level, use all sixty, which makes 98 stories.

A word that the learner had added to their own list before it joined the bank keeps its own card, examples and progress.

Not verified: physical iPad behavior and review by a bilingual editor. Nobody has listened to every new recording.

## Pictures on every screen (v0.27.0)
- 22 screen pictures and 130 covers, one for every story and dialogue (98 stories, 32 dialogues), drawn by `scripts/scenes/covers.mjs`. They are part of the offline files (about 0.5 MB).
- Today, Learn, Lasting, Practice, Progress, Dictionary, placement, profiles, session summaries and empty states use them. Word lists and the back of flashcards show the word's memory scene, except for the twenty trial words.
- Level steps, day dots, coloured level badges and icon tiles.
- Verified: 246 unit tests, 76 Chromium E2E cases, and screenshots at 820×1180, 1180×820 and 390×844 in light and at 820×1180 in dark. Not tested on a physical iPad.

## More dialogues (v0.29.0)

The Real Life Simulator has 44 dialogues instead of 32, two more at each level. They cover small talk on a train, a shoe shop, a gym, a surprise party, a used car, a job call, a four-day week, a friend's essay, a reference, a rumour at work, an exhibition and a public apology. Each has a cover, feedback in both languages and recordings in both voices.

39 words occurred only in texts without marked words, mainly the short Nature stories, so they were never asked again from a text. They are now in these dialogues. A test requires every word outside the teaching trial to be marked in a story or dialogue.

Not verified: physical iPad behavior and review by a bilingual editor. Nobody has listened to every new recording.

## Faster start and a list that keeps its place (v0.30.0)
Measured in Chromium with a four times slower processor, 400 studied words and 12,000 answers. These are not iPad timings.
- Opening Today took 580–650 ms instead of 850–890 ms (medians of nine). First opening of the Dictionary took 90–360 ms instead of 800 ms.
- The entry script is 568 kB instead of 661 kB. The content packs are validated when the app is built, so the app no longer carries or runs that check at start.
- Screens of the tab bar load in the background once Today has settled and an offline copy is active.
- A new screen opens at its top. Going back returns to the same place, and the Dictionary keeps its search, filter and length.
- The update notice also appears on the Lasting tab. Radar words no longer run into their meanings. Progress periods and the category filter are translated.
- Verified: 249 unit tests and 78 Chromium E2E cases. Not tested on a physical iPad. No change to learner data, the schedule or the words of the teaching trial.

## More reading (v0.31.0)

There are 58 reading passages instead of 40, three more at each level: notices, emails, short stories, a review, opinion and history. Each has two questions about details, reasons, tone or what the writer implies. They do not use the words of the running trial. Practice, the mixed exam and the placement test draw from them.

Not verified: physical iPad behavior and review by a bilingual editor.

## Seven-day sets (v0.32.0)

A new screen teaches the same three words on seven study days and then offers the next three. Each level has one set with its own story in seven episodes, so there are 42 short texts with a Turkish translation, a question and recordings in both voices. After the first day every session starts by writing the words from memory, then shows the new episode and ends with an exercise that changes every day. The seventh day asks the words in sentences of the last episode before it is read.

Only one set runs at a time and one day opens per calendar day. A missed day moves the rest back. When the sets with a story are used up, three words from the dictionary continue with dictionary sentences and without a story. The first written answer of a later day counts as an FSRS review.

Today and Learn link to the set. The daily plan, Nature and the Lasting tab are unchanged, so the set comes on top of the daily new words. Words of the teaching trial are never used.

Checked with unit tests and a Chromium E2E run through all seven days on desktop and iPhone 13 sizes. Not verified: physical iPad behavior and review by a bilingual editor. Nobody has listened to the new recordings.
