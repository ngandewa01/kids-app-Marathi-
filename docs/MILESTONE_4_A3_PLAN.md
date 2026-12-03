# M4 phase A3 plan: lesson integration and the pilot recordings

Revision 1. **Status: PLAN ONLY, AWAITING THE OWNER'S REVIEW AND EXPLICIT APPROVAL. A3 is NOT authorised.**
**Documentation only: no application code, scripts, tests, audio files, manifest edit, dependency or curriculum change was made for this plan.**
The companion document `audio-pilot-script-sheet.md` (wording only, nothing approved) is submitted separately.
Parent plan: `MILESTONE_4_PLAN.md` (sections 4, 5, 6, 7, 10, 11.5, 12, 13, 15). Built on: A0, A1 (asset tooling) and A2 (manager, child settings), all accepted or passed by the owner (A2 with deferred checks, `MILESTONE_4_A2_REPORT.md` section 7).

## 0. Where A3 starts from (verified in the repository)

- **No production clip exists.** The registry is empty; 136 assets (111 item words, 25 lesson titles) are `planned`; no recording, placeholder or synthetic voice exists. The A1 manifest has **no** prompt or Gajju assets yet.
- A2 gives: `AudioManager` (one voice, interruption, sequences, gating by the child's settings, S1 no-resume guard, late-event guard, silent failure, lazy), per-child settings, a Sound screen hidden until an approved clip exists, a presentational `SpeakerButton`, the developer panel. **The lesson screens still have no audio** and `useLessonAudio` does not exist.
- The lesson flow is the eight-step `standard` template: `welcome`, `introduction` (flashcard, visual), `look_listen` (flashcard, visual and name), `explore`, `guided_practice` (visual to name, 3 choices), `independent_practice` (mixed, 3 choices), `review` (only if there were mistakes), `completion`. The screens already show: the lesson title and "चला, हे नवीन शिकूया!" (welcome); "प्रत्येकावर बोट ठेवा" (explore); "बरोबर उत्तर निवडा · n / N" (question header); "बरोबर! शाबास!" after a right answer; "पुन्हा प्रयत्न करा" after a wrong tap; "शाबास!" and "तू हा धडा खूप छान पूर्ण केलास!" (completion). A wrong tap only fades that answer; a right answer shows a Next button.
- Open decision **D2 (letters)** stays open: **no letter clip is part of A3.** Open owner tasks that A3 depends on (casting, contracts, educator review) are in section 8.

## 1. Objective and scope

**In scope:** (1) `useLessonAudio` and the lesson-step-to-clip mapping; (2) speaker buttons on the lesson steps, shown only for approved, playable clips; (3) Gajju reactions; (4) automatic narration (parent opt-in); (5) the pilot of 28 clips (no letters): script, recording, review, approval, promotion with the A1 tools, in-app device verification with real voices; (6) the tests that prove progress and stars are unchanged by audio; (7) measurements against the budgets (latency, size, bitrate listening test, memory); (8) the A3 report.

**Out of scope (each needs its own approval):** letter clips (D2); item words and titles of any lesson other than `numbers-01` and `colors-01`, the remaining fixed prompts, and the full Gajju set (A4); production sound effects (D6); the listen-and-pick activity (D7, M6); a volume slider (D8); text-to-speech or any synthetic voice; curriculum or content changes; lesson flow, progress or star rules; characters' artwork (M5); other characters' voices; iOS device work.

## 2. Design

### 2.1 Pieces

| File (new unless stated) | Responsibility |
|---|---|
| `src/features/lessons/lessonClips.ts` | **Pure mapping**: from what a step shows (step type, activity, item, question direction, answer result, stars) to a list of clip requests `{ assetId, kind }`. No React, no audio library. Table-tested. Asset ids are built with the A1 grammar (`mr-IN.narrator.word.<itemId>`, `mr-IN.narrator.title.<lessonId>`, `mr-IN.narrator.prompt.<key>`, `mr-IN.gajju.reaction.<key>`). |
| `src/features/lessons/useLessonAudio.ts` | The **only** place lesson steps and audio meet. Provides `speak(step view)` for speaker buttons and taps, `react(result)` after an answer, automatic narration when a step opens (if allowed), and stops playback on step change, Back, leaving and backgrounding. Uses the A2 manager, settings and lifecycle hooks. |
| `src/features/lessons/*Step.tsx` (modified) | Each step receives an optional `onSpeak` and a `speakerState`, and renders the A2 `SpeakerButton` **only** when the hook says the step's clip is playable. No step imports audio code. |
| `src/features/lessons/LessonPlayerScreen.tsx` (modified) | Creates the hook, passes the callbacks, and calls `react()` from the existing answer handler. It does **not** change what is saved or when. |
| `src/features/lessons/lessonReactions.ts` | Pure: the deterministic choice of a Gajju variant (2.5). |
| `audio-src/mr-IN/manifest.json` (A3 step 2) | **Metadata only**: 7 planned prompt assets and 10 planned Gajju assets are added (the script sheet's ids), and the 28 pilot assets are marked `requiredIn: ["pilot", "release"]`. Nothing is approved by this edit. |
| `src/dev/spikes/AudioA2Check.tsx` (modified) | An option to run latency series on the **production catalogue** (real approved clips), for the budget measurements. |

The manager, adapter, settings, lint rules and registry from A2/A1 are reused unchanged. No new dependency; no library patch; no `mixWithOthers`.

### 2.2 Step-to-clip mapping (the pilot lessons `numbers-01` and `colors-01`; `W(item)` is the narrator word clip)

| Step | Speaker button plays (narration, on tap) | Also when the child taps the thing | Automatic narration (only if the parent turned it on) |
|---|---|---|---|
| `welcome` | **sequence** `title(lesson)` then `prompt.welcome` | n/a | the same sequence when the step opens |
| `introduction` (visual only) | `W(item)` | tapping the card: the same | `W(item)` |
| `look_listen` (visual and name) | `W(item)` | the same | `W(item)` |
| `explore` | `prompt.explore` | tapping an item says `W(item)` (also on the first tap that reveals the name) | `prompt.explore` |
| `guided_practice`, `independent_practice`, `review` question, **visual to name** | `prompt.pick-name` | an answer tap: `W(tapped option)` then the reaction (2.4) | `prompt.pick-name` |
| same, **name to visual** | **sequence** `W(target)` then `prompt.pick-picture-suffix` | an answer tap: `W(tapped option)` then the reaction | the same sequence |
| `review` step opening | `prompt.review` (once, as the step's first line) | as above | `prompt.review` then the first question's clips |
| `completion` | Gajju `finish.<n>-stars` (the on-screen message says the same) | n/a | **not automatic** (see 2.5) |

Rules: a clip that is not approved simply has no speaker button and no sound; the step is today's silent step. A sequence is offered only if **every** part is playable, otherwise nothing (half a sentence is worse than none; this is the manager rule). Nothing in the mapping reveals an answer: a picture-to-name question never says the name; the target word is spoken only in the name-to-picture direction, where it is already on screen as text. English (`en-IN`) has no audio: no buttons.
The generic question header "बरोबर उत्तर निवडा" (`prompt.pick-answer`) is **not used** in the pilot (decision Q1).

### 2.3 Speaker button behaviour

- One button per step, always in the same place relative to the step's main content (below the card, next to the hint, next to the question, next to the title and message), at least 56 dp, with a visible "playing" state; the label is "Hear it again" / "पुन्हा ऐका" (the Marathi is an unreviewed draft); it scales with the text size; no emoji.
- **Pressing it while it plays replays from the start** (a new request interrupts the current one). A failed clip stays pressable once (one failure) and disappears after two (A2 rule).
- It is hidden (not disabled, not labelled "missing") while the master switch is off, narration is off, or the clip is unavailable. Layout does not jump: the space is reserved only when a button can appear; steps without audio look exactly as today.
- It never auto-focuses and is reachable by TalkBack with its label; automatic reading stays suppressed while a screen reader is on.
- Audio never delays the screen: the press returns at once; nothing awaits a clip before a save, a navigation or a button.

### 2.4 Gajju reactions

- A reaction follows the **child's own answer tap**, never a screen opening. Right answer: `reaction.correct.*`. Wrong tap: `reaction.retry.*`. Completion: `reaction.finish.<1|2|3>-stars` only through the speaker button (2.5).
- The tapped option's word plays first, then the reaction (one sequence, so a new tap cancels both). With **character voices off**: a right answer plays only the word; a wrong tap plays the word and then the narrator's `prompt.try-again` (the on-screen text is the same words); with **narration off** and characters on: only the reaction; with both off: silence. The master switch overrides all. This keeps every gate meaningful without anything speaking twice.
- **Variant choice is deterministic** (no randomness, so it is testable): for each kind the next variant is the one after the last used in this session, cycling in a fixed order, and never the same as the previous one. Only approved variants take part; with one approved variant that one repeats.
- Gajju never teaches a word and never gives an instruction the child needs: his lines contain no item words (a script rule and a test over the manifest transcripts).
- A reaction never blocks: the **Next** button, the saved progress and the step change do not wait for it, and moving on stops it (2.6).

### 2.5 Automatic narration (D3: off by default; a parent setting per child)

- Plays only when the child's settings have master, narration and "Read each step aloud" on, **no screen reader is active**, and the clip is approved. It plays the step's lead-in clips (the table's last column) once when the step or question opens, narrator only; **it never plays reactions or the completion message**, and it never plays on a re-render, a save retry or the saved-failed screen.
- It is triggered by the step or question becoming visible (a keyed effect), never by the screen mounting for another reason (a profile switch, a language change, the app returning to the foreground). Resuming a lesson into a step counts as that step opening.
- With the setting off (the default) **zero play calls happen when any screen opens** (tested).
- Screen-reader state is read lazily (`AccessibilityInfo`) when the lesson opens and while it is open.

### 2.6 Stopping (R3 carried into the lesson)

Playback stops on: the Next, Start and Play again buttons; Back; leaving the lesson screen; the step or question changing; the app going to the background or the screen locking (an interruption: final, never resumed); a call, alarm or other app's sound (interruption); headphone or Bluetooth disconnection (interruption); the active child changing; the master switch or the playing kind being switched off. After any of these **nothing resumes**; only the child's next tap plays.

### 2.7 Whose settings, and what changes mid-lesson

The lesson belongs to the child who **started** it (existing rule for progress); its audio follows **that child's** settings, read when the lesson opens (never at app start). Settings change only in the parent area, so they cannot change during a lesson except by the parent leaving the lesson. A read failure uses the defaults for taps and **never** automatic narration (A2 rule U7).

### 2.8 Failure handling (a missing or corrupt clip never blocks anything)

- Missing, unapproved or malformed entries are absent from the catalogue: no button, no sound, no error, no label. A load or play error is swallowed and counted; the clip's button remains for one retry and disappears after two failures in the session.
- **A partial set is the normal case in the pilot:** only `numbers-01` and `colors-01` have clips; every other lesson behaves exactly as today. Within a pilot lesson, any single missing clip silences only that clip.
- Failures reach nobody but the developer panel (counts, unavailable clips). Lesson completion, stars, resume and replay are identical with audio on, off or failing (section 6.1).

### 2.9 Registry and bundle

Approved clips enter the app only through the A1 flow (`audio:promote`, `audio:build`, the registry). The catalogue is loaded for the lesson's language the first time a lesson opens, not at start-up (R7). With clips present, A1 rule 18 starts to require every registered clip to be in the exported bundle and nothing else; the CI bundle checks already enforce it. The Sound entry in the parent area appears by itself when the first clip is approved (A2 Q2).

## 3. The pilot set (28 clips, no letters)

Detailed wording, notes and delivery guidance are in `audio-pilot-script-sheet.md` (wording only; nothing approved). Counts:

| Group | Voice | Clips | Asset ids (A1 grammar) |
|---|---|---|---|
| Item words, `numbers-01` | narrator | 5 | `mr-IN.narrator.word.numbers.1` to `.5` (already planned in the manifest) |
| Item words, `colors-01` | narrator | 5 | `mr-IN.narrator.word.colors.red`, `.blue`, `.green`, `.yellow`, `.orange` (already planned) |
| Lesson titles | narrator | 2 | `mr-IN.narrator.title.numbers-01`, `.colors-01` (already planned; the spoken form is the educator's, section 3.2 of the sheet) |
| Fixed prompts | narrator | 6 | `prompt.welcome`, `prompt.explore`, `prompt.pick-name`, `prompt.pick-picture-suffix`, `prompt.review`, `prompt.try-again` (new planned assets) |
| Gajju lines | Gajju | 10 | `reaction.correct.a` to `.d`, `reaction.retry.a` to `.c`, `reaction.finish.one-star`, `.two-stars`, `.three-stars` (new planned assets) |
| **Total** | | **28** | |
| On hold, not in the pilot | narrator | 1 | `prompt.pick-answer` (the on-screen question header; not used by the mapping) |

Why 28 and not the 12 prompts and 6 Gajju lines of the parent plan: the parent plan's counts were estimates ("about 30"). Derived from the approved step mapping, the narrator needs 6 fixed prompts (a seventh would be invented wording), and Gajju's 10 lines are the full list the pilot review sheet already names, which also lets the pilot test every Gajju situation (all three star outcomes, four cheers to test variety, three gentle retries). Total about 28, as intended.

**Manifest change (metadata only, A3 step 2):** 17 new `planned` assets (6 prompts and 10 Gajju lines for the pilot, plus `pick-answer`, held, with `requiredIn: ["release"]`); the 28 pilot assets get `requiredIn: ["pilot", "release"]`. `audio:check --profile pilot` then fails until all 28 are approved and valid, which is the pilot gate. Nothing is approved, no file is added, no transcript is invented (title transcripts stay `null` until the educator writes the spoken forms).

**Expected size:** about 40 to 60 seconds of speech in total; at about 8 KB per second (64 kbps) roughly 0.3 to 0.5 MB, far under the 4 MB cap; each clip far under 150 KB. Real figures come from the pilot (D10: caps, not promises).

## 4. The pilot process (owner-gated; code can precede recordings because everything is gated by approved clips)

| Step | What | Who | Gate |
|---|---|---|---|
| A3.1 | This plan approved; script sheet reviewed | Owner | Owner's explicit approval |
| A3.2 | Add the 17 planned assets and `requiredIn` marks (metadata only) | Engineer | Owner authorises A3 implementation |
| A3.3 | Casting: narrator and Gajju artists; contracts and rights per `audio-handover.md` section 5; the educator and a native-speaker reviewer named by role | Owner | Contracts signed before any recording |
| A3.4 | Wording approved: the educator completes the review sheet (Part B for the 10 words, Part C titles, Part D prompts and Gajju lines) and the owner approves | Educator, owner | **No recording before this** |
| A3.5 | Recording of the pilot (masters stay outside the repository) | Studio | Per the recording brief |
| A3.6 | Per-clip review: technical, native-speaker pronunciation, educator; then owner approval; each recorded by a person in the manifest (A1 workflow) | Reviewers, owner | Per-clip approvals |
| A3.7 | `audio:promote`, `audio:build`, `audio:check --profile pilot`; commit | Engineer | The pilot gate passes |
| A3.8 | Code: `lessonClips`, `useLessonAudio`, speaker buttons, reactions, automatic narration, tests (can be done while A3.3 to A3.6 happen; with zero clips nothing is visible) | Engineer | Owner authorisation |
| A3.9 | Device verification with real voices on the owner's phone (section 6.3), the bitrate listening test (48, 64, 96 kbps), measurements | Owner, engineer | Recorded with evidence levels |
| A3.10 | A3 report and the owner's decision on commissioning the full set (A4) | Owner | Owner acceptance |

**In-app listening happens after approval.** The registry contains only approved revisions (A1 rule), so the pilot clips are first reviewed as standalone files (technical, native-speaker, educator) and approved, then heard in the lessons. If a clip fails in the lesson, it is **replaced by a new revision** with its own review and approval (A1 immutability: the old revision is superseded, its history kept). This is a deliberate consequence of "approved audio is immutable"; the alternative (a candidate pack built from files outside the repository) would need a local build the owner does not have and a new bypass of the approval rule, so it is **not** proposed.

## 5. Dependencies

1. **Voice artists** (narrator, Gajju) cast and under contract; rights checklist (`audio-handover.md` section 5) completed; contract references available for the manifest. *Owner.*
2. **A qualified Marathi educator and a native-speaker reviewer** (roles named by the owner; no personal data in the repository). The educator completes the sheet; native-speaker reviews each recording. *Owner.*
3. **Wording approved** (script sheet) before any recording. *Educator, owner.*
4. A1 tooling and the pilot profile gate (done); A2 manager and settings (done, deferred device checks noted).
5. A device and about one working day of owner time for A3.9.
6. Unreviewed Marathi strings visible to parents once the first clip is approved (the Sound screen wording, `docs/review-needed.md`) must be reviewed before any build with approved clips goes to anyone but the owner.
7. The studio's deliverables: masters (outside the repository), take sheets and checksums (per the handover process); conversion to `.m4a` (AAC-LC, mono, 48 kHz).
8. D2 is **not** a dependency: no letter clip is in the pilot.

## 6. Tests and verification

### 6.1 Automated: progress, stars, resume and replay are identical with audio on, off or failing

A lesson-parity test plays complete scenarios through the real lesson screens, database and engine, once per **audio mode**, and compares everything the child or the database can observe:

- **Scenarios:** (S1) a perfect run to three stars; (S2) a run with wrong taps that triggers the review step and gives fewer stars; (S3) leaving mid-lesson and resuming at the saved step; (S4) replaying a completed lesson (a new attempt); (S5) a save failure and retry in the middle of the lesson.
- **Audio modes:** OFF (master switch off); ON (all 28 pilot clips approved, fake engine that starts and finishes normally); FAILING (every play throws, or reports an error, or never starts); MISSING (empty registry); INTERRUPTED (the system pauses clips mid-play); STORM (every tap is rapid and every button is mashed).
- **Compared, per scenario, across modes:** the sequence of steps and questions shown; the order of options; the enabled or disabled state of every Next, Start and answer button at each point; the stars shown; the number and content of saves; the normalised `lesson_progress` rows (status, current step, best stars, attempts, content hash, completion), ignoring only timestamps; and the resume point. **They must be equal in every mode.** A mutation check (make audio delay a save or disable a button) must fail the test.

Further automated tests: **zero play calls** when any lesson screen opens, when Home opens, when the child switches, and on a re-render, with automatic narration off; with it on, exactly one lead-in per step opening and none for reactions; **mapping table** over all step types, both directions, the review step and completion, including that no picture-to-name question says the name; speaker buttons only for approved and playable clips (and none for English); sequences offered only when every part is playable; answer taps say the tapped option's word then the right reaction in each gate combination (master, narration, characters); deterministic variant rotation with no immediate repeat and only approved variants; every stop reason in 2.6; settings follow the child who started the lesson; a missing or failing clip leaves the lesson, saves and button states unchanged; accessibility (labels in both languages, 56 dp, 200% text, screen reader suppresses automatic reading); Gajju transcripts contain no item word (a manifest check); the start-up path still loads no audio; lint and layer rules; the normal bundles contain no developer tone or fixture; the pilot profile fails until all 28 are approved and passes when they are (fixtures only, never real clips).

### 6.2 Measurements (A3.9), reported with their evidence level

Tap-to-sound latency for real clips on the owner's phone (request to "playing", JavaScript-visible) as a numbered series, against the **provisional** budgets (200 ms preloaded, 400 ms cold) which are confirmed or changed here; **preloading is not built unless the measured cold latency exceeds 400 ms** (A0 saw 107 to 169 ms for single plays); the actual durations and sizes of the 28 clips and the cap confirmed; the bitrate listening test at 48, 64 and 96 kbps on the phone speaker and earbuds decides the encoding; a long session (many lessons, repeated clips) for responsiveness and, if a tool is available, memory (otherwise stated as not measured); first-screen and first Learn tap times unchanged.

### 6.3 On a real phone with real voices (owner)

Play a whole `numbers-01` and `colors-01` with sound on: every step's speaker button and the right clip; answer taps and Gajju reactions for right and wrong answers, all star outcomes; automatic narration on and off; a screen reader on (TalkBack: no automatic reading, buttons labelled); settings per child; interruptions (call, alarm, other app) during real clips with **no resume**; background and lock; rapid taps; the audio **sounds natural in the sequence** (word then "कुठे आहे?"), is clear on the phone speaker and earbuds, and music in another app returns promptly. A native speaker listens on the phone. Headphones and Bluetooth only with hardware; iOS stays an open gap with no claim.

## 7. Budgets

JavaScript added to the production bundle at most 60 KB (A2 added about 18 KB); audio in the app within the 4 MB cap (provisional until measured); first screen unchanged (74 ms measured on the owner's phone in M3); the tap-to-sound budgets above; a missing or bad clip never delays a screen by more than a frame and never blocks completion.

## 8. Risks

| Risk | Mitigation |
|---|---|
| **Voice production is the critical path** (casting, contracts, review); code finishes first | Code is gated by approved clips, so it can land early and stays invisible; start casting now |
| A word clip followed by "कुठे आहे?" sounds choppy (separate recordings, different intonation) | The pilot judges it on the phone; optional comparison sentences are recorded for the educator (script sheet 5, **not** for the app); if poor, record whole sentences for the question forms in A4 (a manifest and mapping change, not a redesign) |
| The tapped word plus the reaction is too talkative for a 2 to 8 year old | Judged in the pilot with the educator; the reaction can be shortened or made optional by a one-line mapping change |
| Wrong Marathi wording or pronunciation | Every clip needs native-speaker and educator approval; nothing here is approved; the engineer proposes no pronunciations |
| An approved clip fails in the lesson | A new revision with its own approvals (immutable history); no silent replacement |
| Gajju's lines drift into teaching or into disappointment | Script rules, a manifest check that Gajju transcripts contain no item word, native-speaker and educator review |
| Audio changes progress by accident | The parity test across six audio modes with a mutation check |
| Automatic narration surprises a child or a screen-reader user | Off by default; suppressed with a screen reader; once per step; tests |
| First approved clip exposes unreviewed Marathi settings wording to parents | Review it before any wider pilot build (dependency 6) |
| One phone, one Android version; no iOS | Stated in every device result; no iOS claim |
| Unresolved A2 deferred checks (two-child independence on device, start-up timing, T16b, hardware) | Repeated in A3.9 where relevant; none is hidden |

## 9. Acceptance criteria

1. **Zero play calls** when any screen opens (and on profile switch) unless the parent turned automatic narration on for that child; with it on, exactly one lead-in per step opening.
2. Speaker buttons appear only for approved, playable clips, are at least 56 dp, labelled in both languages, and never appear in English or while the master switch is off.
3. The mapping in 2.2 is implemented exactly; no question reveals its answer by sound; answers and taps play the right word; reactions follow the child's own tap and the settings; variants rotate deterministically.
4. **Progress, stars, resume and replay are identical with audio on, off, failing, missing, interrupted and stormed** (the parity test, with its mutation check).
5. A missing or corrupt clip never blocks completion; failures are silent for the child.
6. Stop and no-resume rules in 2.6 hold in tests and on the phone (interruption during real clips).
7. The 28 pilot clips each have recorded technical, native-speaker, educator and owner approvals, a rights record and a measured duration; `audio:check --profile pilot` passes; no letter clip exists; masters are outside the repository.
8. Measurements against the budgets are recorded with evidence levels and the caps confirmed or changed; the bitrate decided by the listening test.
9. All automated checks green (typecheck, lint, format, all suites, content and audio checks, Android and iOS exports with bundle guards); the start-up path still has no audio; no change to curriculum, flow, progress rules or the content database.
10. The A3 report lists implemented, tested, device-tested, not-verified and open gaps. **A3 does not start A4.**

## 10. Decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| Q1 | Pilot of **28 clips** (6 prompts, 10 words, 2 titles, 10 Gajju lines), `pick-answer` held back | **Yes** |
| Q2 | An answer tap says the tapped option's word, then the reaction (as the parent plan approved), judged for talkativeness in the pilot | **Yes**, with the pilot as the test |
| Q3 | With character voices off, a wrong tap falls back to the narrator's `try-again` line; a right answer then plays only the word | **Yes** |
| Q4 | Per-clip approval on standalone files **before** in-app listening; a failing clip is replaced by a new revision | **Yes** (the A1 immutability rule leaves no other safe route) |
| Q5 | No preloading in A3 unless the measured cold latency exceeds 400 ms | **Yes** |
| Q6 | Record two comparison sentences ("लाल कुठे आहे?", "तीन कुठे आहे?"), **not for the app**, to judge the word-plus-suffix prosody | **Yes** |
| Q7 | The manifest edit in A3.2 (metadata only) and the `pilot` profile marks | **Yes** |
| Q8 | The Marathi Sound-screen wording must be reviewed before any build with approved clips goes beyond the owner | **Yes** |
| Q9 | Who are the educator and the native-speaker reviewer (roles only in the repository), and when can casting and contracts start | **Owner to state** |
| Q10 | A3.8 (code) may start before recordings exist, because it is invisible without approved clips | **Yes**, after authorisation |

**Stopping here. A3 is not authorised. Waiting for the owner's review and explicit approval of this plan.**
