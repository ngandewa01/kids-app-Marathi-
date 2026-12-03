# M4 phase A2 report: audio manager and child audio settings

Status: **A2 IMPLEMENTED IN CODE, NOT ACCEPTED. The device checks are NOT done.** Acceptance needs every criterion in `MILESTONE_4_A2_PLAN.md` section 9, including **T7, T8, T9 each 3 of 3 on the production manager (same strategy) and T16**, run by the owner on a phone with the developer APK. Nothing below claims a device result.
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

## 6. Unresolved technical risks (state)

U1 late events from a replaced source: **tested on the fake and mocked library only; the device test T16 is pending.** U2 resolved by the owner's decision (panel only). U3 headphones/Bluetooth, U4 iOS (no claim), U5 focus (observation), U6 one phone and one Android version, U8 lock versus background: **all device-dependent and open.** U7 settings read failure: implemented and tested (defaults, never automatic narration). U9 Marathi wording: unreviewed, listed. U10 `expo-audio` API: read from the SDK 58 docs source and installed types; matches. U11 lazy loading: tested; JS bundle grew 0.4%. U12 the parent grown-up check: unchanged.
