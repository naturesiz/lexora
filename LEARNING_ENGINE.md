# Learning Engine

All logic lives in `src/engine/` as pure functions (tested in `src/engine/engine.test.ts`).

## Two separate numbers per word
| | FSRS recall probability | Learning Score |
|---|---|---|
| Question | Would you remember it *right now*? | How well do you *know* it overall? |
| Source | ts-fsrs stability/difficulty | Word DNA + FSRS stability |
| Range | 0–100 % | 0–100 |
| Used for | scheduling, Memory Radar | mastery, Knowledge Map, analytics |

## Word DNA (`dna.ts`)
Four channels, each an exponential moving average (α = 0.35) of correct answers plus counts:
recognition (meaning choice, T/F, synonyms, antonyms, matching) · recall (typed TR→EN, reverse choice, word formation) · listening · usage (cloze, comprehension, ordering).
Channel strength = EMA × min(1, n/3) — a single lucky answer does not count as mastery.

## Learning Score (`learningScore.ts`)
recognition 20 + recall 25 + listening 15 + usage 20 + retention 20 (log-scaled FSRS stability, 60 days ≈ full). Shown with its breakdown on every word page.

## Learning loop for new words (`learningLoop.ts`)
0 present · 1 recognise · 2 understand (question about the example) · 3 use (cloze) · 4 recall (typed TR→EN) · 5 hear (spoken sentence) · 6 transfer (typed cloze in a *different* sentence).
Words in a batch are interleaved round-robin (spacing within the session). A failed step can move behind up to three steps for other words. It always stays ahead of the next step for its own word.
Graduation enters FSRS with rating by errors: 0 → Good, 1 → Hard, ≥2 → Again. Unfinished words resume at their stage next session. Only incorrect learning attempts for that profile and word since its introduction count toward the initial rating.

## Teaching trial (`teachingTrial.ts`)
For ten words the loop is: 0 plan · 1 typed with a letter skeleton (always assisted) · 2 understand · 3 hear · 4 unaided recall · 5 the pack's unseen `transfer` sentence without a Turkish gloss · 6 a described situation. The number of questions matches the standard loop.

## Successive relearning (`relearn.ts`, `relearnWords.ts`)
The Lasting tab: recall each word once without a hint on day 0, then again after 1, 3 and 7 days. Sessions 1–2 ask Turkish → English, 3–4 a typed cloze. A new word enters FSRS at its first success (Good, or Hard after a mistake). On later days the first answer is a normal review; retries count as practice.

## Reviews
- Flashcards: learner self-rates; FSRS schedules. Self-ratings do **not** change Word DNA (not objective evidence).
- Active recall (`reviewKinds`): asks for typed recall until the latest review of that word was correct, typed and unassisted. The next review then checks the weakest DNA channel. Rating = wrong → Again, typo → Hard, else Good, or Easy after two fast unaided answers at least a day apart (`recallPace.ts`).
- Shadow rule (`gradeShadow.ts`): choices and assisted answers would earn Hard at most. Progress replays the learner's history under both rules on request and compares log loss on answers given at least one day after the previous review. It needs 30 such answers and never changes a schedule.

## FSRS settings
request_retention 0.9, fuzz on, short-term learning steps on, max interval 10 years. Per-user parameter optimisation: roadmap.

## Placement (`placement.ts`)
Rasch model with guessing: P = c + (1−c)·σ(1.6(θ−b)), b = CEFR index (A1=1…C2=6), c = 1/options.
EAP on a θ grid (prior N(2.8, 1.4)). Next item = unused item nearest θ̂. Items per skill: vocab 6, grammar 6, reading 4, listening 4.
Level = round(θ). Strengths/weaknesses = ±0.35 around the mean. Explicitly labelled as an estimate, not a certificate.

## Daily plan (`dailyPlan.ts`)
Order: placement (if missing) → due reviews (≤60 % of time) → new words (halved when >40 due, zero when >80) → Memory Radar rescue (≥3 fading) → weakness work (Mistake Lab topic, else weakest skill).

## Memory Radar
Zones by recall probability: safe ≥90 %, fading 75–90 %, critical <75 %. Priority = (1−R)·0.6 + fragility·0.25 + lapses·0.04.

## Mistake Lab
Grammar topics with ≥2 errors and <75 % accuracy, recency-weighted (half-life 21 days); words missed repeatedly; confusion pairs (same wrong choice ≥2×).

## Question engine (`questions/generate.ts`)
Generated multiple-choice cloze questions show the target Turkish gloss alongside the blank. Distractors use the same part of speech, initial capitalisation and a matching base or attested -ed, -ing or -s form. With fewer than two suitable distractors, the same sentence becomes a typed usage question. These rules do not establish semantic uniqueness for every personal vocabulary list.

Kinds: meaning-choice, reverse-choice, recall-typed, cloze, cloze-context, comprehension, listening-word, listening-sentence, synonym, antonym, true-false, word-formation, matching, ordering, grammar, error-correction, reading.
Distractors: same part of speech, nearest CEFR level. Options use Fisher–Yates without excluding any answer position (including the authored order). Wrong-option explanations (`whyWrong`) come from content (`why` arrays) or are generated ("you chose X, which means Y").
Typing a synonym, or a word that shares the Turkish meaning, redirects the learner without recording an attempt (`nearWords`).
Typed answers: normalised, with the Turkish ı read as i; one edit allowed on words ≥6 letters (flagged as typo, rated Hard).
