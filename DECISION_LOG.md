# Decision Log

Keep lifetime accuracy and errors independent of chart windows. Read all profile attempts for these metrics but return only summaries to React. Use existing date indexes for the eight-week retention trend and six-month activity chart. Keep font variants pending Turkish and IPA offline checks.


Daily reminders stay informational until a scheduler exists. Preserve existing preferences without requesting notification access.

| # | Date | Decision | Why |
|---|---|---|---|
| 1 | 2026-12-18 | React 19 + TypeScript (strict) + Vite 8 | Mature ecosystem, fast builds, easy for other agents to work on |
| 2 | 2026-12-18 | PWA via vite-plugin-pwa (generateSW, `registerType: prompt`) | Installable without App Store; user confirms updates; IndexedDB untouched by SW updates |
| 3 | 2026-12-18 | IndexedDB via Dexie 4 + dexie-react-hooks live queries | Offline, large quota, reactive UI without a custom cache layer |
| D4 | 2026-12-20 | Reset learning rows and profile levels in one Dexie transaction | A failed final write must restore every deleted row |
| K3 | 2026-12-20 | Share one selected-profile query above all routes and tag its result with the requested ID | Suppress stale results during switches. Remount guarded screen state by profile and use the browser locale without a selection. |
| 4 | 2026-12-18 | zustand only for UI state | Learning data already reactive via live queries; avoids duplicated state |
| 5 | 2026-12-18 | ts-fsrs for scheduling | Maintained reference implementation of FSRS |
| Nature | 2026-12-20 | Store each Nature graduation and latest quick-test date on the corresponding profile word | Resume after interruptions, retain FSRS history and exclude prior adaptive-only words. No test cap or missed-day backlog. |
| Phase 8 | 2026-12-20 | Pass remaining exercise counts through daily routes. Match progress to skill and topic. | Preserve standalone practice and the Nature schedule. Estimate practice at 30 seconds per skill question or 40 seconds per targeted grammar item. |
| K2 | 2026-12-20 | Commit dependent answer and card changes together, using the generated question UID as the attempt ID | Prevent duplicate deliveries and make failures recoverable while the session remains open |
| 6 | 2026-12-18 | Content as validated JSON packs (zod) under `/content/packs` | Content independent from code; new packs need no code changes; same schema can validate AI output later |
| D4 words | 2026-12-20 | Validate word rows before one transactional bulk add | One failed insert should never leave the preceding rows imported |
| 7 | 2026-12-18 | Authoring convention: first option is correct; engine shuffles | Simple, reviewable authoring; answers are independent of display order |
| 8 | 2026-12-18 | HashRouter | Works on any static host and in iOS standalone mode without rewrite rules |
| L2 | 2026-12-20 | Use introduction time to recognise partially studied words without cards | Restore the existing stage even for legacy new-labelled rows, without rewriting history |
| D6 | 2026-12-20 | Scope a temporary glob 15.0.9 override to workbox-build | Workbox 7.4.1 declares glob ^11.0.1. This override is outside that range. Verify clean install, both audits, real cache entries and two-build updates. Remove it once upstream resolves to patched dependencies. |
| E2E | 2026-12-18 | Run Playwright against Vite preview after the build job | Tests the production service worker and blocks Pages deployment on browser failures |
| T2 | 2026-12-20 | Run PR checks under a separate read-only workflow | Avoid Pages credentials and deployment concurrency on unmerged code |
| 9 | 2026-12-18 | Hand-written SVG charts instead of a chart library | Smaller bundle, full token control, consistent look |
| E2 | 2026-12-20 | Keep existing item IDs when clarifying a prompt or inference | Preserve links to learner history and avoid retroactive regrading |
| 10 | 2026-12-18 | Web Speech API for pronunciation/listening | Free, on-device, offline on Apple platforms |
| 11 | 2026-12-18 | String UUID ids + `updatedAt` on every record | Ready for last-write-wins sync (Supabase) |
| D2 | 2026-12-20 | Compare owner before modification time when restoring globally keyed records | A newer timestamp cannot transfer a row between profiles |
| 12 | 2026-12-18 | Learning Score separate from FSRS recall probability | Requirement §8; they answer different questions |
| L1 | 2026-12-20 | Recover graduation errors from the existing attempt history for unfinished words | Keep the initial FSRS rating consistent after resuming without adding a second counter to storage |
| 13 | 2026-12-18 | Self-rated flashcards don't update Word DNA | DNA should hold objective evidence only |
| K1 | 2026-12-20 | Use the full review interval for daily active time, capped once | Quiz latency is already inside this interval. Preserve attempt and review timings for analysis. |
| W1 follow-up | 2026-12-20 | Embed version replies directly in the generated service worker after Workbox finishes | A separate import could change between requests and falsely label the older precache. Keep the existing message protocol. |
| 14 | 2026-12-18 | Fonts bundled (@fontsource Inter + Newsreader) | Offline + consistent typography on all devices |
| 15 | 2026-12-18 | Turkish default UI for Turkish devices, switchable per profile | Target audience; each profile chooses |
| D5 | 2026-12-20 | Validate personal examples in the study view and export original examples in JSON | Keep unsupported forms in storage without manufacturing sentence questions |
| 16 | 2026-12-18 | Rank on-device voices instead of paid neural TTS | Free and offline; paid cloud TTS would send text to a third party and needs owner approval |
| 17 | 2026-12-18 | Translations stored next to content (`examplesTr`, `paragraphsTr`), revealed on tap, never shown before answering | Helps comprehension without turning recall into reading Turkish |
| D3 | 2026-12-20 | Accept array fields from JSON word-list exports alongside the original CSV columns | Preserve supported fields without importing record identities or changing the profile backup format |
| E1 | 2026-12-20 | Pair generated cloze prompts with a meaning cue and match case and common inflections | Avoid grading a plausible completion against a hidden intention |
| 18 | 2026-12-18 | Comprehension checks name their example (`check.ex`) | Prevents question/sentence mismatches |
| 19 | 2026-12-18 | SW update check on `visibilitychange` | iOS standalone PWAs resume rather than reload |
| L6 | 2026-12-20 | Shuffle ties before sorting by Word DNA strength and vary formats within each channel | Prefer alternatives to the last format 75% of the time, retaining same-kind comparisons. Skip ambiguous word formation prompts. Keep Nature quick tests and the teaching sequence unchanged. |
| L7 | 2026-12-20 | Keep existing score weights and exclude whole matching rounds from individual evidence | A combined result cannot identify the missed pair. Two perfect attempts reach only 2/3, so the effective 70% recall threshold requires three observations. |
| W1 | 2026-12-20 | Listen to the waiting worker's activation and query its own build metadata | A first visit may have no controller. Reload only after explicit acceptance on a safe screen. Keep Workbox precaching. |
| Loading | 2026-12-18 | Split study content from reading, listening and scenarios at route boundaries | Today uses vocabulary across levels for selection and progress. Workbox precaches every chunk for offline use. |
| 20 | 2026-12-19 | Use unmodified Fisher–Yates for option display | Every answer position, including the first, must be possible; authored options and answer keys remain unchanged |
| D1 | 2026-12-20 | Pin v1 backup validation separately from the Dexie version and preview in a read-only transaction | Unknown input must not reach writes. Recheck timestamps at confirmation so a preview cannot override fresher local data. |

| Release 0.3.1 | 2026-12-20 | Combine audited PRs in a single tested release branch | Avoid intermediate deployments of partially integrated fixes |
Release 0.4.0 combines the two question branches and the PWA feature in a single deployment. User data stays at schema v1.

## Speech
Keep native synthesis and explicit voice choices. Prefer installed voices for offline lessons. Apple quality markers can live in the URI.

## Placement follow-up and content review

After at least four answers, offer new probes for a skill with accuracy ≥80%, estimated ability ≥3.5 and posterior SD ≥0.5. These are provisional product thresholds. Draw at most one C1 and one C2 item for each eligible skill. Exclude previously used source IDs including whole reading passages. Apply the same estimator with no promotion bonus. A one-SD band describes uncertainty under this model. It carries no certified coverage probability.

For new vocabulary, check the intended sense and British transcription against Cambridge Dictionary. Omit syllable separators in broad IPA. Use original examples and Turkish translations. Review sources for [constraint](https://dictionary.cambridge.org/dictionary/english/constraint) and [reconcile](https://dictionary.cambridge.org/dictionary/english/reconcile). Keep existing levels stable pending a separate editorial review of sense-dependent differences. Check new grammar prompts against existing trigger and answer patterns and support listening explanations with words from the audio.

## Phase 10 · Listening evidence

Require start and completion events before a listening answer can count. Ignore callbacks from replaced utterances. A missing English voice, a failed start, a timeout or an interruption permits replay or a neutral skip. A neutral skip advances the lesson stage without creating an attempt. It cannot rate a review card. Exclude unavailable questions from exam denominators and unmeasured listening from placement aggregation. Retain the profile's prior listening level when no listening answer was recorded. Placement history uses the existing answered count to mark unmeasured sections. This needs no database migration.

Playback events cannot establish whether the device was muted. A headless test voice verifies event handling only.

## Personal recall pace
Use a moving personal distribution for meaning, reverse and typed recall separately. The most recent 100 answers of the same kind within 90 days provide candidate comparisons. Require eight valid correct reviews across four other words. Both this answer and the last attempt on the word must be unassisted correct reviews of the same kind at least 24 hours apart, each strictly below the personal lower quartile. Exclude timings outside 0.5–60 seconds from promotion. These are conservative product heuristics, not validated learning outcomes. A slow correct answer earns Good. Typos earn Hard and errors Again. Never infer permanent mastery from speed.

## v0.6.0
Integrate #24–31 together through one release PR. Keep the build-only Workbox override isolated and validate the update from the previous client, including offline reopening. Avoid intermediate deployments.

## 2026-12-21 · Nature closing rounds

Select memory cues from authored word data without external services. Keep the existing v3 backup range. An unfinished word without a card at checkpoint 7 repeats the association round before the unaided test after reopening. Switching to Adaptive resumes at its last transfer step. This may repeat a prompt but cannot skip the last required answer. A successful same-day response is practice evidence only.

## 2026-12-21 · Curated scenes

Use a fixed list of illustrated words and localized captions. No content-derived URLs, new storage, generated pronunciations or network requests to external services. Only the English headword goes to speech synthesis. Preserve the ordinary practice route for unillustrated words. Focus the new Nature heading to avoid scrolling past the scene on small displays.

## 2026-12-21 · Opt-in scene motion

Each allowlisted SVG contains a static illustration and scoped CSS keyframes. The player enables keyframes on a separate image blob only after a tap. It never inserts SVG markup into the page. Revoke the URL on replay, hiding, switching words or enabling reduced motion. The original URL remains available from the existing offline precache. No new dependencies or profile fields.

## 2026-12-21 · Local scene audio and explicit voice comparison

Use four-second procedural mono buffers synthesized on demand. Start the audio context on the user gesture and the buffer on image load. Stop effects on playback replacement, pronunciation, hiding or leaving the page. No microphone, external audio files or additional service. Automatic speech selection prefers installed voices, then dialect and reported tier. Comparison previews must fail visibly instead of silently substituting a different voice. No profile schema change.

## 2026-12-21 · Nature support from local review evidence

Read up to 600 recent profile attempts over 90 days once per Nature review session. Use the two most recent reviews per word, including quiz and Radar reviews. Compare fast typed recall against up to 100 recent typed reviews with the existing lower-quartile rule, excluding the word itself. Require at least eight valid samples from four other words, two correct unassisted responses at least 24 hours apart, and valid timing on both. A miss restores a choice on the next review. Insufficient evidence keeps optional hints available. No fixed response deadline.

The existing unassisted field excludes guesses with invalid timing from speed-based promotion in combination with the duration checks. The hint-used flag is session-only for the summary. Legacy answers with unknown assistance cannot promote the learner.

## Phase 19 · Writing after Nature

Use an optional writing prompt on a story so the story, translation, quiz and writing task travel together. Select the largest overlap with active Nature cards completed today in the current profile. Pack order breaks ties. Use examples for uncovered targets, including custom words. A separate lazy session protects the draft from automatic service worker reloads. Never store, speak or transmit the draft through the app. A vocabulary check can identify listed forms and request context, but cannot establish correctness or recall. It therefore awards no points and changes no review intervals.

## Phase 20 · Observed Nature recall

Use the local dates of Nature graduation and quick review, counting calendar boundaries rather than elapsed hours. Limit each measurement to the earliest quick review per profile, learning date, word and checkpoint. A retry cannot replace the initial result. A missed date yields no sample. Historical review attempts cannot distinguish Nature from other modes, so the migration leaves their origin unknown.

For each checkpoint, divide correct unaided written responses by all first written tests, including hinted responses in the denominator. Show counts immediately and apply the existing ten-review threshold independently to each percentage. Keep recognition separate. Compare counts for the intersection of written tests at both checkpoints to avoid comparing different sets of words. Intervening practice and adaptive choice questions affect the sample. These descriptive counts cannot establish which learning technique caused an improvement. Reuse the profile-scoped Progress query and leave FSRS unchanged.

## v0.7.0 release

Ship phases 14–20 together from the tested Nature stack. Preserve the individual commits and use the Pages workflow after a release PR merge. The new features warrant a minor version increase. Keep the existing service worker update safeguards.

## v0.7.1 · Teach first and separate reset scopes

The original Nature flow redirected learning to a cumulative quiz. Keep its daily queue intact and make review an explicit action while new study is available. Show a recap on re-entry without a stage write. Replaying a checkpoint must neither reset accumulated errors nor count as successful retrieval.

Clear learning history and assessment records independently in profile-scoped transactions. Daily statistics are shared aggregates, so clearing learning removes those totals while clearing placement leaves totals unchanged. Full profile deletion remains the only reset-related action that removes the personal dictionary. No schema migration.

## v0.8.0 · Guided practice before independent recall

Keep guided work local to the teaching card. Only a completed reconstruction allows a new word to be introduced. A recap preserves the saved question stage. Hints, repeated tries and time spent reading do not feed accuracy, recall timing or scheduling. The bilingual word cues load with the precached learning route. No timer forces the learner to wait.

## v0.9.0 · Evidence before recognition

Recognising a word among options does not show that it can be recalled, so the adaptive review now asks for writing until the latest review supplied it unaided. Nature reviews keep their own support rules.

Do not change FSRS ratings on argument alone. Replay past answers under the stricter rule and adopt it only if its prediction error is not higher on real data. Interrupted answers are stored as assisted, so the shadow rule treats them as such.

Accept another word order only when it was checked by hand. Moving an adverb is not grammatical in every sentence. The message for other orders says that the example differs, not that the sentence is wrong.

## v0.10.0 · Compare teaching before extending it

Pair ten words with ten others of the same part of speech and similar level (`engine/teachingTrial.ts`). Record the technique once, when a word is first taught, because the lesson for a word can change later. Words started earlier stay unlabelled and are not counted. Reviews are identical for both groups.

A word keeps its technique until it graduates. In Nature mode the plan replaces questions 1–6 of a trial word. The three daily words, the cumulative review and the two closing rounds are unchanged.

Show counts without percentages or a winner. Ten pairs from one learner cannot establish an effect, and the new lesson may also take longer.

## v0.11.0 · Ship recordings instead of asking for a better device voice

Safari does not offer the downloaded Premium voices to web apps, so the advice in Settings could not work. Generate every built-in text once and ship the files. No paid service and no runtime dependency.

Name each file after a hash of its text (`content/spoken.ts`). Changed text can then never play an old recording, and a test fails until the new one exists. Keep the files out of the Workbox precache: an app update must not wait for them, and a learner needs one accent, not both. The service worker does not handle them. The app reads its own cache first, then the network, then the device voice.

One audio element is reused and started inside the tap, because iPadOS refuses playback that begins after a download. Volume is normalized and the speech rate setting changes playback speed.

## v0.12.0 · Different sentences instead of more symbols

A blank in the sentence the learner has just built tests short-term memory of that sentence. Give each lesson step its own example (`lessonExample`). Words with fewer than four examples, which are the trial words and personal words, keep the original order, so the trial compares what it started with.

Lengthen wrong options rather than shorten right ones, and leave a third untouched. A right answer that is never the longest would be a clue as well.

Do not extend the emoji strips to new words. The teaching method for them waits for the trial result.

## v0.13.0 · Keep a year of study usable

The daily Nature review stays the default, because its cumulative check is the model. Spacing is a choice of the learner and uses the FSRS date the word already has, so there is no second scheduler. Count unaided days on the word state from now on and do not guess them from old answers.

Progress totals are a cache with one check, the number of old answers. Do not add them to backups. The answers remain the source.

Store backup dates per device. A restored file does not prove that the new device has its own copy.

## v0.14.0 · Settings are a layer, not a page

Navigating to Settings unmounted the lesson. Open the same screen in a modal dialog over the route and keep the route for links. Hide the actions that would replace or erase the data the open lesson writes to, instead of handling every combination.

## v0.15.0 · Draw every word except the comparison group

A scene is part of what the trial compares, so its nine comparison words without a scene get none until the results are in. A test fails if one is added by accident.

Draw scenes from shared figures and props in code instead of generated images. They stay small, share one style, work offline and can be corrected by hand.

## v0.16.0 · Widen every level evenly

Add the same number of words to each level, so a learner at any level gets new material. Choose frequent words at A1 to B1 that the bank lacked, and precise words at C1 and C2.

Append the two extra sentences instead of replacing the first ones. Saved answers keep pointing to the sentences they were given for.

Give new words scenes, although the trial is still running. They are not part of the comparison, and the trial words keep their old content.

## v0.17.0 · Meet the words again, then write them later

Rereading feels like knowing. Hide the text and ask for the words, and offer this before the text when the learner returns on a later day. Ask only words from the learner's own lessons.

Plan the recall from existing attempts (`textId@wordId`) instead of a new table, so backups and old versions keep working. Keep it apart from FSRS: a story is extra practice and must not move a word's review date.

Mark target forms in the content instead of guessing them from the spelling. Guessing missed irregular forms such as "forgot".

## v0.18.0 · Same shape for every new word

Keep the package from v0.16.0 (four sentences, Turkish lines, check question, scene, both voices) instead of adding thinner entries. A word without contexts cannot be taught by the current lesson.

List accepted sentence orders by hand and test that the tiles can spell them. A general rule for moving adverbs would also accept wrong English.

## v0.19.0 · One minimum for all words

Give every word outside the trial six sentences, so reviews do not repeat the newer words' sentences sooner than those of older words. Append the new ones, because saved answers point to sentences by position.

## v0.20.0 · Unread before random

A text read twice tests memory of the text, not reading. Order passages and listening items by the attempts that already exist instead of adding a "read" flag, so backups and the schema stay the same.

Keep two questions per passage, because the daily plan counts two passages of two questions.

## v0.21.0 · Eight questions for every grammar topic

A topic lesson asks up to eight questions, so fewer than eight meant the same set every time. Fill every topic before adding more topics than needed.

Explain the rule in Turkish next to the English one. A learner at A1 cannot learn a rule from a sentence that is harder than the rule. Questions and answer notes stay in English.

## v0.22.0 · Longer listening texts, one speaker each

Most listening items were one sentence, which tests a detail and not understanding. New texts have several sentences and at least one tempting detail that is not the answer. Each has one speaker because each accent has one recorded voice; a dialogue read by one voice would be confusing.

## v0.23.0 · New dialogues use words no text had used

Planned recall in a text only works for words that some text carries. New dialogues therefore take their marked words from those no story or dialogue carried yet, at the level of the dialogue. Words of the running teaching trial stay out.

## v0.24.0 · Every word occurs in a story or dialogue

A learner should meet each word outside its own lesson. New words added to the vocabulary therefore need a story or dialogue in the same release; the test fails otherwise. The words of the running teaching trial are the only exception.

## v0.25.0 · Successive relearning in its own tab

Chosen because it combines the two effects with the best support, recall and spacing, and adds a rule the app lacked: a missed word returns the same day until it is recalled. Rawson and Dunlosky (2022) report 68% against 26% after a week for spaced and massed recall. Guessing before learning was rejected because it hurt cued recall in three experiments with foreign words (PMC8673917). The learner writes their own link because links with recall beat rereading in Qu et al. (2024).

The gaps of 1, 3 and 7 days are a product choice. A meta-analysis found equal and expanding gaps equivalent.

Keep it apart from Learn and Nature, so neither changes. Store the days in the word state, because a hint or a mistake must survive leaving the session. Only the first answer of a later day counts as a review. A retry follows the shown answer.

## v0.26.0 · Ten words per level

New words are spread evenly over the levels, so every learner gets some, and the level tests keep their balance. The words of the running teaching trial and their examples are unchanged. Alternative word orders are listed only where they were checked by hand and the tiles can build them.

## v0.27.0 · Pictures on every screen

The lessons had drawn scenes while the rest of the app was text. The screens now use pictures from the same script kit, so the app has one style, works offline and needs no image service. Pictures are still, because motion belongs to the word scenes. The twenty trial words show no thumbnail in lists or on flashcards, so the comparison stays fair.

## v0.29.0 · Every word is marked in a text

Occurring in a text was not enough: only marked words are asked again after a day, a week and three weeks. The test now checks for the mark. The Nature stories stay as they are, because changing them would change the Nature session.

## v0.30.0 · Check content at build time

The packs ship with the app and cannot change afterwards, so checking them on every start only cost time. An invalid pack now stops the build. Backups and imported words are still checked in the app.

Load Today before the first render. After a lazy screen has shown its empty fallback, React holds the content back for about 300 ms. Screens that are already loaded therefore render directly.

Preload other screens only from the offline copy, and stop as soon as a new worker appears. A release removes the files of the previous version from the server and, once accepted, from the offline copy.

## v0.31.0 · Split Turkish meanings once

Each question compares the Turkish meanings of its word with the whole bank. The split is now kept in memory, because its cost grew with the bank and pushed a unit test over its time limit on CI. The questions do not change.

## v0.32.0 · Seven-day sets beside the Lasting tab

The Lasting tab waits 1, 3 and 7 days and asks each word on its own. The owner asked for the same three words on seven days in a row, which needs a shared day for the group and content for each day. It is therefore a separate schedule (`WordState.week`), not another setting of the Lasting tab.

Writing comes before the text of the day, because the text shows the answers. A missed word is repeated within the writing part for the same reason.

The words of a group carry the same `group` key, so profile deletion, reset and backup need no new table.
