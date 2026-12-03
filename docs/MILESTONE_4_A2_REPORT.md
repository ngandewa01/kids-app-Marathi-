# M4 phase A2 report: audio manager and child audio settings

Status: **A2 ACCEPTED BY THE OWNER on 2026-12-03 (section 8; earlier "passed with deferred checks", section 7).** The mandatory T7, T8, T9 requirement (3 of 3 each on the production manager) is MET and T16 passed 3 of 3; the checks listed in section 7 were deferred by the owner and are **NOT verified**. Acceptance needs every criterion in `MILESTONE_4_A2_PLAN.md` section 9, including **T7, T8, T9 each 3 of 3 on the production manager (same strategy) and T16**, run by the owner on a phone with the developer APK. Nothing below claims a device result.
Authorised by the owner on 2026-12-03 (decisions A79). Plan: `MILESTONE_4_A2_PLAN.md` revision 2. A3, recordings, letters, lesson integration, curriculum and M5 are untouched.

## 1. What was built

| Area | Files |
|---|---|
| Audio rules (pure TypeScript, no React, no data) | `src/audio/{settings,catalogue,engine,manager,productionCatalogue}.ts` |
| The only `expo-audio` importer | `src/audio/expoEngine.ts` (lazy player and audio mode; S1 `clear()`; watchdog; per-request tokens) |
| Settings storage | `src/data/repositories/childSettings.ts` (generic, knows nothing about audio) and two store actions `readChildSettings`, `writeChildSetting`; **no migration** |
| Feature glue | `src/features/sound/{soundSettings,useSoundSettings,useApplyChildSound,useAudioLifecycle,audioRuntime,SoundScreen}.tsx` |
| UI | `src/ui/components/SpeakerButton.tsx` (presentational, **not placed on any lesson screen**); parent `Sound` screen; route `src/app/(parent)/sound.tsx`; a lazy entry in `parent.tsx` |
| Strings | `sound.*`, `parent.sound` in `mr-IN.ts` (DRAFT, unreviewed; listed in `docs/review-needed.md`) and `en-IN.ts` |
| Lint | `eslint.config.js`: only `expoEngine.ts` (and `src/dev`) may import `expo-audio`; the audio layer may not import data, domain, content, features, screens, ui or React |
| Developer panel | `src/dev/spikes/AudioA2Check.tsx`, `audioA2/{protocol,log}.ts`, marker `AUDIO_A2_PANEL`; opens the Sound screen in a modal (U2) |
| Test support | `test-support/audio/fakeEngine.ts` (never imported by `src/`) |
| Guards | `scripts/assert-no-dev-tools.mjs` gained the A2 markers and the developer tone ids |

**Manager behaviour (each has tests):** one voice at a time; a new request interrupts and cancels any sequence; sequences in order with a gap and cancelled together; settings gate every request (master overrides all; kinds independent; automatic narration needs master, narration and its own switch, narrator only, never with a screen reader); turning a setting off silences a playing clip; stop on screen exit, background, child change; a pause nobody asked for is an interruption that clears the source and is final; late events from cleared or replaced sources are ignored (generation token, and a finish only counts after the clip was seen to start); sound nobody asked for is silenced and counted; a missing, malformed, failing or never-starting clip is silent, and after two failures it is no longer offered; `play` never waits; nothing is created or loaded until the first accepted request.

**Settings:** `audio.enabled`, `audio.narration`, `audio.characters`, `audio.effects`, `audio.autoNarrate` stored per child as `"1"` or `"0"` in `child_settings`; missing, corrupt or unknown values mean the defaults (automatic narration off), so damage can never switch something on. A read failure uses the defaults and is logged for developers. A failed write puts the switch back and says so.

## 2. Requirements R1 to R8 (plan section 0.1): where each is proved

| # | Proved by (automated unless stated) |
|---|---|
| R1 per-child settings | `childSettings.test.ts` (two and three children, delete, reopen the database file), `sound.test.tsx` (screen keeps each child's own values), store test |
| R2 no audio on launch, Home, screen open, profile switch | `manager.test.ts` (no engine call from construction, settings, context), `sound.test.tsx` (mounting, child switching: engine call log empty), `audioStartup.test.tsx` (importing every route, rendering Home, profiles, parent and settings: no sound library loaded, no manager, no player, no audio mode) |
| R3 stop on navigation, background, calls, alarms, other apps, headphones | `manager.test.ts` stop and interruption tests; `sound.test.tsx` AppState and screen-leave tests; **device: T7, T8, T9 and hardware (not yet run)** |
| R4 never resume | `manager.test.ts` (a fake library that tries to resume is made unable to), `expoEngine.test.ts` (the `clear()` sequence pause then `replace(null)`); **device T7, T8, T9 3 of 3 (not yet run)** |
| R5 late events ignored | `manager.test.ts` (cleared source, replaced source, old token, 20 rapid replacements), `expoEngine.test.ts`; **device T16 (not yet run)** |
| R6 missing or invalid clips | `manager.test.ts`, `settings.test.ts` (catalogue ignores unusable sources) |
| R7 lazy | `audioStartup.test.tsx`, `expoEngine.test.ts` (no player, no mode, no timer until the first play), bundle measurement below |
| R8 ready for A3 while hidden | `soundSettings` functions and hooks tested with no screen; the route and screen tested directly; the entry appears by itself when `hasApprovedClips()` is true (tested with a mocked registry) |

## 3. Tests and checks (this commit)

| Check | Result |
|---|---|
| `npm run typecheck`, `lint`, `format:check` | pass |
| `npm test` | **689 tests, 51 suites, all pass** (before A2: 580 tests, 43 suites; **A2 adds 109 tests in 8 suites**: manager 38, expo engine 16, settings and catalogue 8, guards 7, child settings 9, A2 protocol 11, start-up 4, sound screen, button and hooks 16) |
| M0 to M3, A0 and A1 regression | the existing suites pass unchanged (the A0 panel and its tests are untouched) |
| `validate:content`, `content:check`, `audio:check --base HEAD`, `audio:gate` | pass; the 136 seeded assets remain `planned`; the registry is empty |
| Android and iOS exports | `check:bundle` and `check:audio-bundle` pass on both |
| Developer-tools control (Android) | contains `AUDIO_A2_PANEL`, `dev.narrator.word.tone` and the tones; both guards fail on it, as designed |

**Bundle sizes (Hermes JS bundle, normal build):** Android 4,589,413 bytes (A1: about 4,571,236; **+18,177 bytes, +0.4%**); iOS 4,602,157 bytes (A1: 4,584,008; +18,149). Whole `dist/`: Android 5,155,302, iOS 5,168,235. Developer control: 9,039,277 bytes (tones and panel).

## 4. Decisions and constraints kept

No new dependency; no library patch; **no `mixWithOthers`** (the audio mode is `duckOthers`, silent switch respected, no background playback, asserted by a test); `expo-audio` read from the SDK 58 documentation source and the installed types before writing the adapter (the keepAudioSessionActive default is false, so the library releases the session after playback; an optional engine setting `releaseSessionAfterClip` exists purely to compare on the phone for U5 and is OFF by default); no volume slider; the Sound entry hidden until an approved clip exists (Q2); the Sound screen reachable in developer builds only through the A2 panel (U2); the A0 prototype is untouched and is deleted only in a separate commit after acceptance (Q4); no recordings, letter clips, lesson integration, curriculum or M5 work.

## 5. Device verification: NOT YET DONE

**Developer APK:** GitHub Actions run `47172174690` (Android APK workflow, `build_kind=test`, `include_dev_tools=true`), artifact **`kids-learning-test-apk`** (20.1 MB), built from commit `c573dcb` (same A2 code as `60aeb0c`; the later commit only adds documentation). A first attempt (run `47171111347`) failed in Gradle on an Android NDK download error (infrastructure; the push build of the same code succeeded) and was re-run. It is a debug-signed test build with the developer tools; it is not a release candidate.

**How to run (owner):** install the APK, open Developer tools, find the **Audio A2** section (above the A0 section). Create at least two child profiles first (for the per-child check). Then:
1. **T7 call, T8 alarm, T9 other-app audio:** choose the test chip, press Start test (a 20 s tone plays), cause the interruption within 10 s, press "Interruption is over", do nothing for 60 s. Three valid passes each; an inconclusive run is not counted. The strategy shown is S1 (production manager).
2. **T16:** press "Run T16" three times (20 rapid requests each); each should show PASS.
3. **T17 focus:** play music in another app, press "Play 5 clips", and note whether the music returns to normal volume within about a second (YES/NO buttons). If NO, switch "Release session after clip" ON and repeat; this is the comparison for risk U5.
4. **T18 hardware** (only if you have it): unplug headphones or disconnect Bluetooth during a tone; press the matching button. Otherwise it stays an unverified gap.
5. **Per-child and silent child switching:** change the child with the chips (nothing may play; "Requests" should not change), open "Open the Sound screen" (modal), switch settings for each child, and try the Narration, Character and Automatic narration buttons to see them gated.
6. Press **Share report** and send me the text.


To be run by the owner with the developer APK (A2 panel in Developer tools): T7, T8, T9 3 of 3 each on the production manager with the same strategy (S1); T16 three passes; T17 focus restoration within about one second (observation); T18 headphone and Bluetooth only if hardware exists; per-child settings and silent child switching through the panel's Sound screen; start-up and first Learn tap times unchanged. **Results will be recorded here with their evidence level when the owner shares the panel's report. Until then A2 is not accepted.**

### 5.1 Device results received (owner's report from the A2 panel, Android 36; evidence level E: I read the full report text and checked every run against its log)

**Mandatory requirement (plan Q5): T7, T8, T9 each 3 of 3 with the same strategy S1 on the production manager: MET, and every run is valid.**

| Run | Started | Interrupted at | "Interruption over" | Result | Valid? |
|---|---|---|---|---|---|
| T8 #1 (alarm) | 00:15:54 | 00:16:00 (6 s into the tone) | 00:16:06 | PASS 00:17:08 | valid |
| T8 #2 | 00:17:54 | 00:18:00 | 00:18:07 | PASS 00:19:09 | valid |
| T8 #3 | 00:20:54 | 00:21:00 | 00:21:05 | PASS 00:22:08 | valid |
| T7 #1 (call) | 00:22:49 | 00:22:54 | 00:22:57 | PASS 00:24:01 | valid |
| T7 #2 | 00:24:22 | 00:24:26 | 00:24:29 | PASS 00:25:31 | valid |
| T7 #3 | 00:25:45 | 00:25:49 | 00:25:53 | PASS 00:26:56 | valid |
| T9 #1 (other app) | 00:27:32 | 00:27:34 | 00:27:47 | PASS 00:28:49 | valid |
| T9 #2 | 00:29:23 | 00:29:30 | 00:29:34 | PASS 00:30:37 | valid |
| T9 #3 | 00:30:39 | 00:30:43 | 00:30:46 | PASS 00:31:49 | valid |

Each run shows a playing tone interrupted by the system ("the player stopped without being asked to"), the owner pressing "Interruption is over", then 60 s with no unrequested sound. Cross-checks: the manager counters (`interruptions: 9`, `unrequested: 0`, `failures: 0`) equal the nine recorded runs; `stops: 3` equals the three "test cancelled" lines; `finished: 6` is one tone that played to the end (00:17:52, not recorded, correct) plus the five T17 clips; three earlier starts were cancelled and one finished uninterrupted, and none of those was recorded as a pass (correct). In this report no invalid run was recorded as a pass (unlike A0, where one T9 run was invalid).
- **`ignoredEvents: 12`:** twelve library events for cleared or replaced sources were dropped by the manager (the A0 finding that the library reports "finished" for a cleared source, now seen on the device with the production code, and ignored as designed).
- The manager settings shown in the report have `autoNarrate: true` (the owner turned it on for the active child through the Sound screen); all test requests were taps, so this did not affect them.
- Alarm interruptions begin on the minute (hh:mm:00), consistent with alarms.

**Still missing for acceptance (A2 stays NOT accepted); a second report with the same log (91 lines) added only the T17 observation:**
1. **T16 rapid replacement: 3 of 3 PASS (third report, 00:40; the app had been restarted, so that report's T7 to T9 counters show 0/3 because the panel keeps its records in memory only; the T7, T8, T9 evidence above is from the earlier report).** Each run: 20 requests accepted, exactly 1 clip finished, 0 unrequested sounds, nothing left playing. **Caveat, stated plainly:** the "stale events ignored" counter was 0 in all three runs. With requests 60 ms apart and a start latency of roughly 100 to 200 ms (A0), the earlier clips were replaced BEFORE they started, so no clip was replaced while actually playing and no late event from a replaced source arrived. T16 as defined in the plan therefore passed, but it did **not** exercise the case risk U1 is about (a clip replaced mid-play, then its stale finish). The cleared-source case (12 events dropped, T7 to T9) was exercised on the device; the replaced-while-playing case is covered by automated tests only. A stronger variant (T16b: a request every 350 ms so each clip starts, plays briefly and is replaced) is proposed, awaiting the owner's decision.
2. **T17 focus restoration: OBSERVED, YES.** The five clips were played with music in another app (00:34:58 to 00:35:09, all finished, session release OFF = the default) and the owner recorded **"T17: YES" at 00:36:21** (music returned to normal volume within about one second). **This is an observation by ear, recorded about 70 seconds after the clips, not a measurement** (the library reports no focus events). With the default configuration no extra session release is needed, so `releaseSessionAfterClip` stays OFF.
3. **Per-child device check: PARTLY evidenced.** The third report's log shows "child settings applied" twice, 1 s apart (00:40:07 and 00:40:08), which fits a child switch, and the manager's counters show 60 requests, which is exactly the three T16 runs (3 x 20): **the child switch made no request and played nothing (silent, R2 on the device).** What the report does not show is whether the two children's switches differed (independence) and whether the values survived a restart: `autoNarrate` is true in the manager settings in both the first and the third report, which is consistent with persistence across the restart but does not say which child was active. **Needs the owner's one-line answer** (see the A2 conversation); until then independence on the device is recorded as automated tests only.
3b. **Start-up and first Learn tap times unchanged** (plan section 7, item 5): not yet measured on the device with the A2 build. Run the existing timing check in Developer tools and share its numbers; compare with the M3 figures.
4. **Headphones and Bluetooth (T18):** no observation; remains an unverified gap unless hardware is tried.
5. Not tested and not claimed: screen lock as distinct from background (the log shows "app went to background" entries; whether a lock-screen press occurred is not identifiable), iOS, a second phone or Android version.

## 6. Unresolved technical risks (state)

U1 late events from a replaced source: **tested on the fake and mocked library only; the device test T16 is pending.** U2 resolved by the owner's decision (panel only). U3 headphones/Bluetooth, U4 iOS (no claim), U5 focus (observation), U6 one phone and one Android version, U8 lock versus background: **all device-dependent and open.** U7 settings read failure: implemented and tested (defaults, never automatic narration). U9 Marathi wording: unreviewed, listed. U10 `expo-audio` API: read from the SDK 58 docs source and installed types; matches. U11 lazy loading: tested; JS bundle grew 0.4%. U12 the parent grown-up check: unchanged.

### 5.2 Fourth report (owner, 00:44 to 00:45): gating and sequence observed on the device (evidence level E)

A short session after an app restart (counters restarted; no recorded runs, so the T7 to T9 and T16 records above come from the earlier reports). The log shows, with the child's settings in force (all on, `autoNarrate` on): a narration tap, a character tap and an automatic request each **accepted**; a new request **interrupting** the clip that was playing (the 00:45:27 automatic request got no "finished" because the 00:45:28 tap replaced it, and that tap was replaced by the 00:45:30 character tap); the three-clip sequence playing in order (tone-1, tone-2, tone-3 finished at 00:45:32, :33 and :34); a **missing clip blocked silently** (`blocked: 1`, no sound, nothing else affected); and a started T9 test that was interrupted but not completed (not recorded, correctly). `unrequested: 0`, `failures: 0`.

## 7. Owner's decision to pass A2, and what was deferred

On 2026-12-03, after reading the status of the outstanding checks, the owner wrote: **"Finish it off... Let's see this later...for now pass it"**. Recorded as the owner passing A2 for now with the remaining checks deferred to later. This is **not** a statement that those checks passed.

**Evidence the pass rests on (device, Android 36, owner's reports read by me):** T7, T8, T9 each 3 of 3 valid with S1 on the production manager; T16 3 of 3 (with the caveat in 5.1); T17 focus restoration YES by ear; a silent child switch; gating, interruption of a playing clip by a new request, sequence order and a silent missing clip (5.2). Automated: 689 tests, lint, typecheck, format, both bundle guards and the real GitHub CI.

**Deferred by the owner and NOT verified (to be done later):**
1. **Per-child independence on the device** (two children with different switches), beyond the automated tests; silent switching itself was observed.
2. **Start-up and first Learn tap timing** with the A2 build (the existing timing check); only the automated start-up tests (no audio code loaded) support this.
3. **T16b** (replacement of a clip while it is actually playing, then its stale finish): covered by automated tests only; T16 as defined never replaced a clip mid-play (stale events ignored: 0).
4. **Headphones and Bluetooth disconnection** (no hardware tried), **screen lock** as distinct from background, **iOS** (no claim), **a second phone or Android version**.
5. The Marathi settings wording is an unreviewed draft; the Sound screen is hidden until an approved clip exists, so its on-device appearance for a parent was only seen inside the developer panel.

**Not authorised by this pass:** A3, recordings, letter clips, lesson integration, curriculum, M5. The A0 prototype is still in the repository; deleting it is the separate cleanup commit approved in Q4, **not yet done** (awaiting the owner's go).

## 8. Owner's formal acceptance of A2

On 2026-12-03 the owner wrote: **"A2 is formally ACCEPTED. I explicitly AUTHORISE A3 implementation."** A2 is closed. Evidence recorded accurately (owner-run on an Android 36 phone with the developer APK, reports read by me, every run checked against its log):

| Check | Result |
|---|---|
| T7 call interruption | **3 of 3 passed** (valid runs) |
| T8 alarm interruption | **3 of 3 passed** |
| T9 other-app audio | **3 of 3 passed** |
| T16 rapid source replacement | **3 of 3 passed** (as defined: 20 requests, 1 finish, 0 unrequested; no clip was replaced mid-play) |
| T17 audio focus restoration | **observed YES**, by ear, with the default setting (an observation, not a measurement) |
| Per-child settings independence | **verified by the owner:** Child 1 Narration OFF while Child 2 Narration ON; the values persisted after restarting the app; switching was silent |

**Documented gaps that remain (NOT passed, NOT claimed):** **T16b** (replacement of a clip while it is actually playing, then its stale finish) is **untested** on the device (automated tests only); **headphone and Bluetooth disconnection** is **untested**; **iOS** is **unverified** (no iOS device; no claim); **start-up and first Learn tap timing with the audio build is deferred**. Also still true: one phone and one Android version; screen lock as distinct from background not separately observed; the Marathi settings wording is an unreviewed draft.
