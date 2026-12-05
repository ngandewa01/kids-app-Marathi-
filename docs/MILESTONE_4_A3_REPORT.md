# M4 phase A3 report: lesson audio integration (code), pilot not recorded

Status: **A3 CODE IMPLEMENTED; NOT ACCEPTED. No device test of A3 has been run.** Authorised by the owner on 2026-12-03 (decision A87) under `MILESTONE_4_A3_PLAN.md` revision 3.
**Not authorised and not done:** the A3.2 manifest edit (the manifest is unchanged at **136 planned assets**, nothing approved), any recording or import of production audio (**none exists**), contracts, curriculum changes, M5. The 28-clip pilot remains the approved target; `pick-answer` stays outside it.
Because no clip is approved, **a normal build plays nothing and shows no speaker button** (verified). Everything below is tested with fake engines and, on the phone, with developer tones that stand in for the pilot ids; none of it is production audio.

## 1. What was built

| Area | Files |
|---|---|
| Pure step-to-clip mapping, answer sequences, reaction policy (data) | `src/features/lessons/lessonClips.ts` |
| Deterministic reaction rotation (never the same line twice in a row) | `src/features/lessons/lessonReactions.ts` |
| What the lesson shows, reduced for the audio code (read-only) | `src/features/lessons/lessonAudioView.ts` |
| **The only place steps and audio meet**: a one-way observer | `src/features/lessons/useLessonAudio.ts` |
| One speaker button per step (renders nothing unless the clip can play) | `src/features/lessons/StepSpeaker.tsx`; optional `speaker` prop on `WelcomeStep`, `PresentStep`, `ExploreStep`, `PracticeStep`, `CompletionStep`; wiring in `LessonPlayerScreen.tsx` |
| Lazy lookup of the lesson's manager (loads nothing while no clip is approved) | `src/features/sound/audioRuntime.ts` (`getLessonAudioManager`) |
| Manager timing events for the pilot evaluation (observe only) | `src/audio/manager.ts` (`onTiming`) |
| Failure containment in the A2 lifecycle hook | `src/features/sound/useAudioLifecycle.ts` |
| Developer panel: developer tones as the 28 pilot ids, timing summary against the approved thresholds | `src/dev/spikes/AudioA3Check.tsx`, `audioA3/{protocol,pilotTones}.ts` (markers `AUDIO_A3_PANEL`, `dev.pilot-tone`) |
| Tests and test support | `__tests__/features/{lessonClips,lessonAudio,lessonAudioParity}.test.ts(x)`, `__tests__/dev/audioA3.test.ts`, additions to `__tests__/audio/manager.test.ts`; `test-support/{lessonHarness.tsx,audio/pilot.ts,audio/autoEngine.ts}` |

**Not touched:** `src/domain`, `src/data` (runner, repositories, migrations, store), `src/content`, `content-src`, `audio-src`, `useLessonPlayer.ts`, the lesson flow, progress rules, curriculum. No new dependency, no library patch, no `mixWithOthers`.

## 2. Conformity with plan revision 3

| Requirement | Implementation | Evidence |
|---|---|---|
| Step-to-clip mapping (2.2) | `speakRequests`: welcome = title then welcome prompt; flashcards = the item word; explore = explore prompt; picture-to-name question = `pick-name` (never the name); name-to-picture = word then `pick-picture-suffix`; first question of the review step starts with `review`; completion = Gajju's finish line for the stars | `lessonClips.test.ts` (table), `lessonAudio.test.tsx` (real screens) |
| One accessible speaker button per eligible step, at least 56 dp; a second press replays | `SpeakerButton` via `StepSpeaker`; label "Hear it again" / "पुन्हा ऐका"; absent (no space, no label) unless every clip of the step can play | tests: sizes, labels, replay, one per step, partial sets, sequences offered only whole |
| Taps say the word (card, explore cell, answer) | `tapItem`, called after the lesson has handled the tap; a card tap uses a non-accessible `Pressable` wrapper so the screen reader still meets the card exactly as before | tests incl. the unchanged accessibility of the card |
| Gajju reactions only after the child's own answer; word then reaction; fallbacks | answers are **observed from the lesson's state after it changes** (eliminated options, solved), never from a handler; `answerRequests` with the Q3 fallbacks (characters off: right = word only, wrong = word then narrator `try-again`; narration off: reaction only) | `lessonAudio.test.tsx` (every gate combination), `lessonClips.test.ts` |
| No immediate repetition of reaction lines | `createReactionRotator`: fixed cycle, skips unavailable variants, never the previous one when there is a choice | `lessonClips.test.ts` (including every subset of variants, 25 draws each) |
| Automatic narration OFF by default, narrator only, suppressed with a screen reader, once per opening | keyed effect on the step or question; needs master, narration and the child's own switch; never reactions or the finish line | tests: zero plays at every opening by default; each opening once when on; screen reader; narration or master off |
| Respect the child's settings | read for the child when the lesson opens (not at start-up); until known nothing is offered or played; a read failure uses the defaults and never automatic narration | tests |
| Missing or corrupt clips fail silently | absent from the catalogue = no button; a failing clip is swallowed, counted, hidden after two failures | tests with throwing, erroring, hanging engines; partial sets |
| Lazy loading | with no approved clip `getLessonAudioManager` returns null and loads **no** audio code or sound library; with clips it is created on the first lesson, not at start-up | `audioStartup.test.tsx` (A2) still passes; a test shows the lesson loads no `expo-audio` with an empty registry |
| Sound entry hidden until an approved clip exists | unchanged from A2 (`hasApprovedClips()`) | A2 tests still pass |
| **INV-1** | see section 3 | parity tests, mutation checks |

## 3. INV-1 (permanent): how it is guaranteed and proved

**By construction:** the hook is a one-way observer; it returns only speaker props and a tap callback; every call into the audio code is wrapped so a throw changes nothing; no lesson control's enabled state or step change refers to audio; the lesson engine, saving, data and content code import nothing audio (a static test scans 30+ files); the answer is handled and its state changes **before** the audio reacts to that state.

**Parity test** (`lessonAudioParity.test.tsx`): five scenarios (a perfect run to three stars; a run with mistakes, the review step and fewer stars; leaving half way and resuming; finishing and playing again as a new attempt; a save that fails and is retried) played through the real screens and database, once per audio condition: no audio at all (baseline); sound switched off; sound on with the speaker pressed on every step; automatic narration; every play throws; every clip reports an error; every clip hangs; the system interrupts every clip; a partial set; a storm of presses and taps; **fault injection** (a manager whose every call throws; a manager that says clips are playable and throws on play, stop and interrupt). After every action it records the steps, questions and options on screen, every control and its enabled and selected state, all text and the stars shown, the saved progress (status, resume step, best stars, attempts, content hash), the saved step results, and the number and timing of saves. **Every condition equals the baseline.**

**Mutation checks.** (1) The comparison itself fails for a change in each protected item: correctness feedback, a step result, completion, the completion screen, stars, best stars, resume step, attempts, step order, option order, a control's state, a save's content, one save too many or missing, an extra action (15 cases). (2) **Real code was deliberately broken and the tests failed each time (then restored):** the Next button disabled while a clip plays (3 tests failed); an answer ignored while a clip plays (3 failed); the play call left unguarded (2 failed); the stop on step change left unguarded (5 failed). One mutation (the unguarded play) was not caught at first because the exploding-manager condition reports nothing as playable; a condition where clips are playable but play throws was added, and the mutation is now caught.

## 4. Tests and checks

| Check | Result |
|---|---|
| `npm run typecheck`, `lint`, `format:check` | pass (0 errors, 0 warnings) |
| `npm test` | **769 tests, 55 suites, all pass** (A2: 689 tests, 51 suites; **A3 adds 80 tests in 4 new suites**: mapping and rotation 22, lesson screens with audio 25, INV-1 parity 25, panel protocol 5, plus 3 manager timing tests) |
| M0 to M3, A0, A1, A2 regression | the existing suites pass unchanged (the lesson screens look and behave exactly as before when no clip exists) |
| `validate:content`, `content:check`, `audio:check --base HEAD`, `audio:gate` | pass; **manifest 136 assets, 0 approved**; `audio-src` and `content-src` unchanged |
| Android and iOS exports | `check:bundle` and `check:audio-bundle` pass on both |
| Developer-tools control (Android) | contains `AUDIO_A3_PANEL` and `dev.pilot-tone` and the tones; both guards fail on it, as designed |

**Bundle sizes (Hermes JS, normal build):** Android **4,642,946** bytes (A2 4,589,413; +53,533; A1 4,571,236); iOS **4,655,507** (A2 4,602,157; +53,350). Whole `dist/`: Android 5,208,835, iOS 5,221,585. Developer control: 9,068,949.
**Budget flag:** the M4 plan proposed **at most 60 KB** of JavaScript added to the production bundle. The cumulative growth since A1 is **+71,710 bytes (+1.6%)**, which is **11.7 KB over** that proposed figure. Cause: the lesson screen now reaches the audio code, so `expo-audio`'s JavaScript enters the normal bundle for the first time (before A3 only developer code imported it). The native library was already in the app. This is reported, not hidden; the owner decides whether to accept it or raise the figure (the budget is labelled "Proposed" and is due to be confirmed after the pilot). **Resolved 2026-12-04 (decision A93): the owner approved a hard ceiling of 75 KB for cumulative M4 JavaScript growth; the measured +71.7 KB leaves about 3.3 KB of headroom. The 60 KB figure above is the original proposal and is kept as history.**

## 5. Findings and design consequences (stated plainly)

1. **Distractor words are silent in the pilot.** Question options come from the whole category, so a wrong tap on an option such as `numbers.8` (not one of the ten pilot words) plays only the reaction, with no word. Correct answers and the pilot lessons' own words play fully. This follows the approved "partial set" rule and goes away when the full set is recorded (A4); it affects how the pilot sounds and should be remembered when judging the word-plus-reaction sequence.
2. The answer reaction is driven by **observing the lesson's state**, not by wrapping the answer handler. This is stricter than the plan's wording (INV-1) and also makes resuming into a half-answered question react to nothing.
3. A **fault-injection gap** in my first parity test (above) was found by the mutation check and closed.
4. The A2 lifecycle hook could throw if the manager did; it is now contained (INV-1).
5. With tones standing in for clips, the timing numbers prove only that the measurement works; the 3.5 s median and 5 s maximum are evaluated with the real recordings, and **never at the cost of natural Marathi delivery**.

## 6. Developer APK and device checks (NOT yet done)

**Developer APK:** GitHub Actions run **`47194973538`** (Android APK workflow, `build_kind=test`, `include_dev_tools=true`), artifact **`kids-learning-test-apk`** (about 20 MB), built from commit **`a42ef5a`** (the A3 code; later commits are documentation only). The push build of the same code (run `47193604572`) and the Checks workflow (run `47193604670`) also **succeeded**. It is a debug-signed test build with the developer tools, not a release candidate.

**Nothing below has been run on a device. Do not read any of it as passed.**

### How to test on the Android phone

1. Download the artifact `kids-learning-test-apk` from run `47194973538` (GitHub, Actions, Android APK), unzip, install, open the app. Make sure at least one child profile exists.
2. **Developer tools**, section **Audio A3**: press **Install the tones (28 pilot ids)**. (Developer tones now stand in for the pilot clips. They are not production audio and exist only in this developer build.)
3. Go to the child side, **Learn**, open **अंक १ (Numbers 1)**. Check, step by step:
   - **Welcome:** a **speaker button** ("पुन्हा ऐका") appears; press it: two tones (title, welcome line). Press again: it replays.
   - **Flashcards (10 cards):** a speaker button each time; tap the card itself: a tone; the Next button works whether or not a tone plays.
   - **Explore:** a speaker button; tapping each cell plays a tone.
   - **Questions:** a speaker button on each question (one tone for "what is it called", two tones for "where is it"). **Tap a wrong answer, then the right one:** you should hear a word tone (only if that answer is one of the ten pilot words) and then a **different, higher tone (Gajju)**; the Gajju tone for right answers rotates and **never repeats back to back**.
   - **Completion:** a speaker button plays Gajju's finish tone.
   - Open **रंग १ (Colours 1)** and repeat briefly. **Open any other lesson:** it must have **no** speaker button and no sound at all.
4. **Nothing may play by itself** when a screen opens (automatic narration is off by default). Then, in Developer tools **Audio A2**, **Open the Sound screen**, turn **Read each step aloud** ON for the child, and open the lesson again: each step should read its lead-in once when it opens, with **no** reactions and **no** finish line automatically. Turn it off again afterwards.
5. **Interruptions:** while a tone plays, take a phone call, set off an alarm, or start another app's audio: the tone stops and **never resumes**. Lock the screen or go Home: it stops.
6. **Leaving:** press **Next** or **Back** while a tone plays: it stops.
7. **The lesson is never affected:** play a whole lesson with sound on, then again with **Sound** switched off in the Sound screen (or Narration, or Character voices off): the steps, answers, stars, saving and Next buttons behave exactly the same.
8. Press **Share report** in the Audio A3 panel (and in Audio A2 if you changed anything) and send me the text. The A3 panel summarises the answer sequences against the approved thresholds (median at most 3.5 s, maximum at most 5 s; **with tones these numbers only prove the measurement works**).

**Report each result with what you actually saw.** If a step could not be done (for example no call possible), say so; it stays unverified.

### First device observations (owner, developer APK, 2026-12-04; evidence level: screenshots read by me, partial)

- **The speaker button appears on a flashcard** (the "एक / 1 of 5" card) once the tones were installed and the child's Sound settings allowed it; **pressing it plays a developer tone** (a beep). This is expected: **no recording exists**, so a tone stands in for each word; the real words ("एक") can only be heard after recordings are approved, and no synthetic voice is used.
- Before that the owner saw **no button** on a card: the panel showed the tones ON, and my test harness shows that **Narration OFF or Sound OFF for the child hides the button on the welcome page and the cards** (with Character voices off only, the button stays). The owner then saw the button after checking the settings; the exact setting that had been off was **not stated**.
- **Two cosmetic defects seen in the screenshot:** the button was left-aligned instead of centred, and its visible label showed only "पुन्हा" instead of "पुन्हा ऐका". Both are fixed in the code (centred; the label is no longer squeezed) with a test of the visible text; **the fix is not yet in a built APK and not yet confirmed on the device**. The cause of the cut label was not established from the screenshot, so the fix is defensive and must be re-checked on the next build.
- **Everything else in the device checklist (steps 3 to 8 above) has not been reported yet and remains unverified.**

### Owner's A3 device report (developer APK, 2026-12-04; evidence level E: I read the full report text and its 90-line log)

**Seen working on the device (from the log and counters):** word tones on speaker and card taps (`word.numbers.1`, `.2`, `.3`, `.5`); the explore prompt; rapid explore-cell taps each replacing the last; the question prompt `pick-name` once per question opening **with automatic narration ON** (the report's settings show `autoNarrate: true`), each cut when the step changed ("STOP the step changed"); **Gajju's three-star finish line** played at completion (by the speaker, never automatically; the one request blocked in the counters is the completion step's automatic request, blocked by design); leaving the lesson screen stopped a playing tone ("STOP the screen was left"); `failures: 0`, `unavailable clips: none`; **`unrequested: 0`: no sound ever played that nobody asked for**; `ignoredEvents: 16`: stale events were dropped as designed.

**A real defect found, and fixed (not yet confirmed on the device):** twice, a step change was followed **10 to 16 ms later** by "INTERRUPTED the player stopped without being asked to", which **cut the new step's opening tone** and counted as an interruption (`interruptions: 3` includes these two false alarms). Cause: a status event from the **previous** clip (playing, then not playing) arrived just after the next clip was requested and was taken for the new clip starting and then being paused. This is exactly the replaced-while-playing case (**T16b**, untested until now) that risk U1 described. **Fix:** `expoEngine` ignores status events in the first 60 ms after a request (a real clip cannot start sooner than about 100 ms: A0 measured 105 to 197 ms); a clip that is really playing and a real interruption of it are unaffected. Regression test added (it fails without the fix, as checked). **This changes code accepted in A2**; the T7 to T9 interruption results were taken seconds into a clip and the change does not touch that path, but a quick re-run of them is advisable at the owner's discretion.

**Not shown by this report (so NOT verified):** the welcome page's two tones (the lesson resumed past it); **Gajju's answer reactions after a right or a wrong tap and their rotation** (none was heard to the end: the owner pressed Next within about 0.5 to 0.8 s of an answer, before the reaction began, so `Answer sequences heard` is 0; wait about two seconds after tapping an answer); other lessons being silent; the lesson behaving the same with sound switched off; TalkBack; screen lock; which setting the three "player stopped" events came from (call, alarm or other app: only the 05:07:04 one coincides with going to the background; the other two were the false alarms above). The tones' durations (about 0.8 to 1.2 s) are not real clip lengths.

### Owner's second A3 device report (same session, OLD build; evidence level E: I read the full 184-line cumulative log)

The log restarts at 04:37, so this is the **same session on the first developer APK**: neither fix had been installed yet. **Seen:** the welcome title tone, the review prompt, Gajju's retry rotation (`retry.a` then `retry.b`, never the same line twice in a row), 103 requests, `failures: 0`, no clip hidden. **Defects, same family as before:** a third and fourth false "INTERRUPTED" (an old-build timestamp, 05:08:24) and one false `UNREQUESTED` **11 ms after a step-change stop**: after `clear()` the previous clip's last `playing` status arrived while nothing was expected, and was taken for sound nobody asked for. **Second fix (not yet confirmed on the phone):** `expoEngine` now ignores status events for 60 ms after a **clear** as well as after a request, and the watchdog stays quiet inside that window and reports afterwards. Sound that really plays unasked is still reported once the window has passed (tests). Three new tests (stale `playing` 11 ms after a clear is ignored; reported after the window; watchdog quiet then loud); the first fails without the fix (checked). 775 tests in 55 suites; Android Hermes bundle about 4.6 MB; `check:bundle` and `check:audio-bundle` pass. **Still not heard to the end:** answer reactions (wait about two seconds after tapping). No evidence of a resume after an interruption was broken.

### Owner's third A3 device report (developer APK run 47273499876, commit 834d99d, 2026-12-04; evidence level E: full 108-line log and counters read)

**New build confirmed by the fresh log (restart 10:34) and fresh counters.** Counters: requests 65, accepted 63, blocked 2, finished 22, stops 22, **interruptions 0, unrequested 0, failures 0, ignoredEvents 0**. **Seen on the device:** both welcome tones (title, then the welcome prompt; not verified before); word tones; explore and `pick-name` prompts; step-change stops with no cut opening tone; **no false interruption and no false UNREQUESTED in about 22 step-change stops** (the two adapter fixes behave as intended in this session; one session, so "not seen again", not proof); one wrong-answer reaction (`retry.a`) heard to the end; the same reaction twice in a row: 0. **Not shown (unverified):** right-answer reactions and the rotation (answer sequences: 5, one heard to the end, four cut by the next tap); the completion step and finish line (none in this log); which two requests were blocked (likely the completion step's automatic request, by design, but not shown here); real timings (tones only); other lessons silent, sound-off parity, TalkBack, screen lock, real call/alarm/other-app interruptions, headphones; iOS (no claim). The owner was asked for one more short test: tap a correct answer and wait about 3 s, repeat for wrong answers, finish a lesson, share the report.

### Owner acceptance (2026-12-04)

The owner wrote "a3 accepted". **A3 is ACCEPTED** as implemented (commits up to `834d99d`; docs `0f6b39e`). Evidence level for the acceptance: automated tests (775 in 55 suites), INV-1 parity and mutation checks, and three owner device reports on Android with developer tones. **Gaps carried forward, not closed by this acceptance:** right-answer reactions and their rotation not heard to the end; completion step and finish line not seen in the last report; other lessons silent, sound-off parity, TalkBack, screen lock, real call/alarm/other-app interruptions and headphones untested; iOS unverified (no claim); real voices, durations and naturalness (pilot evaluation 6.4) not possible until recording. **The bundle-size figure (+71.7 KB against the proposed 60 KB cap) was NOT decided by this message; it was decided later the same day: ceiling raised to 75 KB (A93).** **Not authorised by this message:** the A3.2 manifest edit (manifest stays at 136 planned, 0 approved), recording or importing production audio, contracts, curriculum changes, M5, A0 prototype deletion.

### A3.2 pilot manifest update (2026-12-05, A95)

Authorised by the owner after a written review. Metadata only: **153 planned assets, 0 approved**; 17 assets added (6 prompts and 10 Gajju lines for the pilot, plus held `prompt.pick-answer`); `requiredIn` changed to `["pilot","release"]` on the 12 existing pilot assets and nothing else on existing assets (the diff removes exactly 12 lines, all that one). Transcripts of the new assets are null (the script sheet is unapproved). Validation: `audio:check --base HEAD` passes; `--profile pilot` reports exactly **28** problems (all rule 16, unapproved), `--profile release` **153**; `audio:seed` adds 0 and is idempotent (the manifest is kept in the seed's sorted order); `audio:gate` passes; new test file `pilotManifest.test.ts` (8 tests; a mutation making `pick-answer` pilot-required fails 3 of them) and one updated assertion in `tooling.test.ts`; 760 tests in 55 suites; typecheck, lint, Prettier clean; Android Hermes 4,643,171 bytes (+71,935 since A1, under the 75 KB ceiling), iOS 4,655,732; bundle guards pass on both. **Remaining blockers for recording:** script wording approval (educator, native speaker, owner), artists and contracts, the recording itself; none authorised.

### A3.3 Pilot script review package (2026-12-05, A96)

Documentation and one test only. `audio-pilot-script-sheet.md` is now revision 2 (all 28 clips with purpose, context, Marathi draft, engineer English gloss, delivery, recording type and source; every row DRAFT / UNAPPROVED); `audio-pilot-review-log.md` is the per-clip sign-off log for the educator, the native speaker and the owner (all 28 Not reviewed). `finish.three-stars` is documented against the app's two on-screen texts (4.1). The comparison sentences stay review aids outside the 28 and the manifest. `__tests__/audio/pilotScriptSheet.test.ts` (18 tests) reconciles the 28 ids with the manifest and the lesson mapping, checks DRAFT status and required fields, and checks that no Gajju line contains an item word (four deliberate breakages each fail it). No manifest, code, recording, artist or contract change.

### A3.3 owner wording consolidation (2026-12-05, A97)

Documentation and tests only. The owner personally reviewed all 28 pilot clips and selected the Marathi wording; `audio-pilot-script-sheet.md` is now revision 3 and `audio-pilot-review-log.md` tracks four separate statuses per clip (owner wording selection: done; educator review, native-speaker review, owner final confirmation: pending; recording approval: pending, not authorised). The ten item words were accepted as spoken forms (not a pronunciation sign-off; नारिंगी kept, not केशरी). Four picture-finding variations were approved as an approach: **proposed pilot 31, manifest and mapping 28 (153 assets), unchanged**; id options, migration implications and a deterministic resume-stable selection rule are documented (sheet 3.1.1) for a later authorisation. Findings recorded for the educator: `correct.c` "एकदम" contains the letters of the number word "एक" (4.2); "चला … शिकूया!" is repeated by title and welcome (5.1); "चित्र" and "काय" for numeral and colour lessons; "हरकत नाही" repeated across three lines; spoken lines differ from the on-screen text for welcome, explore, try-again and the titles. Tests: `pilotScriptSheet.test.ts` now 29 (exact wording of all 28, status separation, variations and the 28 versus 31 statement, no wording or approval in the manifest, the documented "एक" overlap). No manifest, mapping, code, recording or contract change; no recording or production approval occurred.

### Still open (not hidden)

Deferred from A2 and untested: start-up and first Learn tap timing with the audio build, T16b (replace a clip while it plays), headphones and Bluetooth, a second phone. iOS is unverified (no iOS device; no claim). Real voices, real durations, the real naturalness of "word then reaction", and the pilot evaluation of 6.4 can only be done after the pilot is recorded, reviewed and approved, which is **not authorised yet**.

## 7. Commits

Code: `a42ef5a`. Documentation: the commit after it (this report, HANDOFF, roadmap, decisions A88, plan implementation notes).
