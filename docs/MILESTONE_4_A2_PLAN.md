# M4 phase A2 plan: audio manager and child audio settings

Revision 1. **Status: PLAN ONLY, AWAITING THE OWNER'S REVIEW AND EXPLICIT APPROVAL. A2 is NOT authorised.**
**Documentation only: no application code, scripts, tests, audio files, dependency or curriculum change was made for this plan.**
Parent plan: `MILESTONE_4_PLAN.md` (sections 2, 5, 7, 8, 9, 12, 15). Built on: A0 (`MILESTONE_4_A0_REPORT.md`, accepted), A1 (`MILESTONE_4_A1_REPORT.md`, accepted 2026-12-03).

## 0. Where A2 starts from (verified in the repository)

- **No approved clip exists.** The registry `src/audio/generated/mr-IN.ts` is empty; 136 assets are `planned`; no recording, placeholder or synthetic voice exists. So in A2, **nothing is audible in a normal build**. A2 builds and proves the machinery; real voices arrive in A3.
- `expo-audio` ~58.0.12 is installed and used only by the developer-only A0 panel (`src/dev/spikes/`). No production code imports it. No new dependency is proposed.
- A0 gave the audio configuration and the interruption guard to carry forward: `playsInSilentMode: false`, `interruptionMode: 'duckOthers'`, `shouldPlayInBackground: false`; guard **S1** (on any pause the manager did not request: pause, `replace(null)`, cancel the queue, do not touch the player until the child's next tap); a "finished" event for a cleared source is ignored. **Evidence level:** one Android phone, one Android version (36); T7 and T8 3 of 3 valid, T9 2 valid plus one invalid run; owner accepted A0 on those terms. iOS is untested.
- The table `child_settings (child_id, key, value, updated_at)` exists, deleted with the child, listed in `CHILD_OWNED_TABLES`. **No code reads or writes it yet.** No migration is needed (decision D4).
- The lint layer rules already forbid `domain` from importing audio. There is no rule yet for the audio layer itself.
- The lesson screens, the lesson engine and progress code have **no audio** and stay that way in A2.

## 1. Objective and scope

**In scope (A2):**
1. `AudioManager`: the rules of playback (one voice at a time, interruption, sequences, stopping, no automatic resume, silent failure, settings gating).
2. The **engine adapter**: the only file that imports `expo-audio`; and a **fake engine** for tests.
3. The **clip catalogue** over the generated registry (empty today).
4. **Child audio settings**: storage in `child_settings`, defaults, per-child application, the parent **Sound** screen (five settings, effects row hidden).
5. A presentational **`SpeakerButton`** component (not placed on any lesson screen).
6. The lint rules for the audio layer and the single `expo-audio` import.
7. A **developer-only check** (a panel in developer tools) that drives the production manager on a real phone with developer tones, and repeats the T7, T8, T9 no-resume tests against the production manager.
8. Documentation, tests, bundle and start-up guards.

**Out of scope (each needs its own approval):** lesson integration and `useLessonAudio` (A3); placing speaker buttons on lesson steps (A3); any recording, pilot batch or clip approval (A3); letter clips (D2); the listen-and-pick activity (D7, M6); production sound effects (D6); a volume slider (D8); background music; text-to-speech; curriculum or content changes; M5 artwork; new dependencies; iOS device work.

## 2. Architecture

### 2.1 Layers and files

```
screens / features ──► audio (manager, catalogue, settings rules) ──► expoEngine.ts ──► expo-audio
        │
        └── useSoundSettings (feature) joins: data (child_settings) + audio/settings (rules)
domain, content, data: never import audio.   audio: never imports data, domain, content, features, screens, ui.
```

| File (new) | Responsibility |
|---|---|
| `src/audio/engine.ts` | The `AudioEngine` interface and event types only. No library import. |
| `src/audio/expoEngine.ts` | **The only file that imports `expo-audio`.** One long-lived voice player, created on first use, never at start-up. Applies the audio mode once. Reports `started`, `finished`, `failed`, and `paused-by-system`. |
| `src/audio/manager.ts` | `createAudioManager(engine, catalogue, clock)`: the rules (2.2). Pure TypeScript; fully testable on the fake engine. |
| `src/audio/catalogue.ts` | `assetId -> playable source or null`, from the generated registry (loaded lazily, once). Injectable for tests. |
| `src/audio/settings.ts` | Pure: the keys, defaults, parsing of stored text, serialising, and `effective(settings)` (what may play). No storage, no React. |
| `src/audio/fakeEngine.ts` (test-support side) | A scriptable engine: finish, fail, pause-by-system, resume-by-library (to prove the manager prevents it). Lives under `test-support/` and is never imported by `src/`. |
| `src/data/repositories/childSettings.ts` | Generic per-child key and value read and write on `child_settings`. **Knows nothing about audio.** |
| `src/features/sound/useSoundSettings.ts` | Loads the active child's `audio.*` values, applies them to the manager, saves changes. The only place data and audio settings meet. |
| `src/features/sound/useAudio.ts` | Provides the manager to screens (lazy), stops audio when the screen unmounts, when the app goes to the background, and when the active child changes. |
| `src/ui/components/SpeakerButton.tsx` | Presentational: states `idle`, `playing`, props `label`, `onPress`. At least 56 dp, fixed icon (no emoji), label scales with text. |
| `src/app/(parent)/sound.tsx` | The parent Sound screen. |
| `src/dev/spikes/AudioA2Check.tsx` and helpers | Developer-only panel (marker `AUDIO_A2_PANEL`), excluded from normal builds like the A0 panel. |

The A0 prototype (`src/dev/spikes/audioA0/guardedPlayer.ts`) is **not edited**. The production manager re-implements S1 with tests; the A2 panel uses the production manager. The A0 files are removed in a separate commit **only after** the owner accepts A2.

### 2.2 `AudioManager` rules (each has a test)

1. **One voice at a time.** Narrator and Gajju share the voice channel and never overlap. A new request **interrupts** the current clip and cancels any queued sequence.
2. **Sequences** (for example fixed instruction, then the item word) play in order; a new request, a stop or an interruption cancels the whole sequence together. A pause between parts is a fixed short gap.
3. **Requests carry a kind** (`narration`, `character`, `effect`) and an origin (`tap` or `auto`). The manager checks the child's effective settings **at request time**: master off blocks everything; narration, character voices and effects each gate their own kind; `auto` additionally needs "Read each step aloud" and no active screen reader. A blocked request does nothing and says nothing.
4. **Turning a setting off while a clip plays stops it immediately**, and drops the queue.
5. **Stop** (a method with a reason) is called on: step change and screen exit (by the hook), the app going to background or the screen locking, the active child changing, and the master switch going off. After a stop **nothing resumes**.
6. **No automatic resume (mandatory, not weakened).** Any pause or stop the manager did not request is an **interruption**: pause, clear the source, cancel the queue, mark the player "needs a fresh start", ignore the library's late "finished" event for the cleared source, and play again **only on the child's next tap**. This covers calls, alarms, another app's sound, headphone or Bluetooth disconnection (the library pauses on those; the guard makes the pause final). Strategies S2 and S3 stay documented fallbacks; **S4 (`mixWithOthers`) is not used without the owner's separate approval**; if a device shows a resume the guard cannot stop, A2 reports it (S5) and proposes, never silently adopts, a patch or a new library.
7. **Failure is silent and never blocks.** A clip that fails to load or play is swallowed; the screen and the lesson are unaffected. The manager counts failures per clip for the session; **after two failures the clip is reported as unavailable** (its speaker button disappears quietly, no message to the child). The developer panel shows the counts.
8. **Fire and forget.** `play` returns immediately; nothing awaits audio before saving, navigating or enabling a button. Audio events are never saved and never count as answers.
9. **Lazy.** Importing the manager or the catalogue creates no player, sets no audio mode and loads no clip. The player and the audio mode are created on the **first** accepted request.
10. **Release audio focus promptly** when a clip ends, so a parent's music returns to full volume (measured on the phone, see section 7).

### 2.3 Settings semantics

| Key | Default | Meaning |
|---|---|---|
| `audio.enabled` | on | Master. Off: nothing plays, no speaker buttons or sound reactions. Overrides the rest. |
| `audio.narration` | on | The narrator: speaker buttons, taps on items and answers. |
| `audio.characters` | on | Gajju's reactions (and later characters). |
| `audio.effects` | on | Defined from the start so no later change is needed; **the row is hidden while no production effects exist** (D6). |
| `audio.autoNarrate` | **off** | "Read each step aloud". Needs master and narration on. Suppressed while a screen reader is active. |

- Stored as text `"1"` or `"0"` per child; an absent or unreadable value means the default. A child with no rows gets the defaults. **No migration; no new table.**
- A write is an upsert with `updated_at`. If a write fails, the switch returns to its previous position and the parent sees a short message; the manager keeps the old value.
- **Switching the active child applies that child's settings** and stops any playing clip. A lesson already open keeps the child it started with, as progress does today (`useLessonPlayer` rule); the audio settings read at lesson open follow that child.
- Deleting a child deletes its settings (already guaranteed by the table).
- **Where it is read:** when the Sound screen or a lesson screen opens, never at app start (the start-up path stays free of audio and of the settings read).

## 3. The parent Sound screen

- Reached from the parent area (a new button next to "Settings"), behind the **existing grown-up check**. A child cannot reach it.
- Shows **one child at a time** with a row of child chips at the top (the active child selected first), because the settings are per child. Five rows (effects hidden): a switch, a label and one line of help each. "Read each step aloud" is shown disabled with a reason when master or narration is off.
- Large targets (at least 56 dp), switch labels readable at 200% text, nothing conveyed by colour alone, labels in both languages through the existing string files. **No volume slider** (D8): a short line says the device volume buttons control loudness.
- Strings (draft; **the Marathi is new wording and is unreviewed**; it goes into `docs/review-needed.md` and needs a native speaker before public release): Sound, Narration, Character voices, Sound effects (hidden), Read each step aloud, "Use your device's volume buttons to change loudness".
- English (`en-IN`) has no audio; the screen still works there (settings exist) but shows nothing about missing recordings.

## 4. Compatibility and what does not change

Lesson engine, flows, activities, stars, resume, replay, `lesson_progress`, all migrations, the content database, the artwork registry, the curriculum and the A1 tooling are **unchanged**. A2 adds no step type and no content. The start-up path (first screen) imports no audio module: guarded by a test like the existing content start-up test. Normal bundle size grows only by the small JS of the manager (measured and reported; the registry is empty so no audio is added).

## 5. Lint, CI and bundle guards

- ESLint: `src/audio/**` may not import `data`, `domain`, `content`, `features`, `app`, `ui`, `react-native` UI code; **only `src/audio/expoEngine.ts` may import `expo-audio`** (a `no-restricted-imports` rule with a file exception); `src/domain/**` rule unchanged.
- Once app code imports the registry (the catalogue does), the A1 rule 18 begins to require every registered clip in the bundle: it holds trivially with zero clips and is exercised by the existing unit tests.
- The developer panel is excluded from normal builds exactly like the A0 panel (marker `AUDIO_A2_PANEL`, tone names and hashes; `assert-no-dev-tools` and `check:audio-bundle` both extended and proved by a developer-build control).
- CI additions: none beyond new tests and the extended markers.

## 6. Automated tests (fake engine; no phone needed)

- **Manager:** one voice at a time; a new request interrupts; sequence order and joint cancellation; every gating combination of master, narration, characters, effects, auto, screen reader (a table test, including "master overrides each"); turning a setting off mid-clip stops; stop reasons; **no resume**: a fake library that resumes by itself after a pause is stopped by the guard, for pauses during a clip, during the gap between sequence parts, and with a late "finished" for a cleared source; headphone disconnect and background are interruptions; a failing clip is silent; two failures hide it; failures do not block later requests; lazy: importing creates no player and sets no mode; `play` never awaits.
- **Settings:** parse and serialise round trip; unknown or corrupt text gives the default; defaults; per-child isolation (two children with different settings, switch, each keeps its own, a child with no rows gets the defaults); persistence across a database reopen; a failed write reverts and keeps the old value; deleting a child removes its settings.
- **Repository:** upsert, read all for a child, no cross-child leakage, no audio knowledge (no `audio.` string in the repository file).
- **UI:** Sound screen shows five rows with the effects row hidden, switches change stored values, "Read each step aloud" disabled when needed, child chips switch the child, labels in both languages, tap targets at least 56 dp, 200% text, no volume control exists; `SpeakerButton` states, label, size; grown-up check required.
- **Guards:** the start-up path loads no audio module and reads no settings; no `src/` file outside `expoEngine.ts` imports `expo-audio`; `src/` imports nothing from `test-support`; the layer lint rules fail on a deliberate violation; the developer panel markers and tones are absent from normal Android and iOS exports and present in the developer control build; progress, stars and resume are identical with audio on, off and failing (the manager is not wired to lessons in A2, so this is asserted at the manager boundary and finished in A3).
- **Regression:** all existing suites (M3, A0, A1) stay green; the A0 panel tests are untouched.

## 7. Device verification (developer panel, real phone)

The same discipline as A0: results are reported with their evidence level, and **nothing is claimed that was not run**. Tones are developer-only and never in a normal build.

1. The production manager: one voice at a time, interrupt, sequence, replay, stop on background and on lock, two failing sources (a deliberately bad file) stay silent.
2. **T7 call, T8 alarm, T9 other-app audio, each 3 of 3 valid with the production manager** (same protocol and validity rules as A0, session-captured test and strategy, interruptions of a playing clip only). Plus headphone and Bluetooth disconnect when hardware is available.
3. Audio focus released after a clip: with music playing in another app, the music returns to full volume promptly (observed and described; not instrumented).
4. Settings behaviour in the panel: master and each kind change what plays; switching child changes it.
5. Start-up and first Learn tap times unchanged (the existing timing check).
6. Gaps stated up front: **iOS cannot be tested** (silent switch, session release, interruption resume); one phone and one Android version; speech clarity under ducking can only be judged with real voices in A3; latency budgets are confirmed only in A3 with real clips.

## 8. Expected files

**Created:** the files in 2.1; `__tests__/audio/{manager,settings,catalogue,guards}.test.ts`, `__tests__/data/childSettings.test.ts`, `__tests__/features/sound*.test.tsx`; `test-support/audio/fakeEngine.ts`; `docs/MILESTONE_4_A2_REPORT.md`.
**Modified:** `eslint.config.js`; `src/i18n/packs/{mr-IN,en-IN}.ts` (strings); `src/app/(parent)/parent.tsx` (one button); `src/app/(parent)/_layout.tsx` if a route entry is needed; `scripts/assert-no-dev-tools.mjs` (A2 markers); `src/dev/spikes/SpikesScreen.tsx` (the panel entry); `docs/{HANDOFF,decisions,MILESTONE_4_PLAN,review-needed,architecture}.md`.
**Not modified:** the lesson screens and hooks, `src/domain`, `src/content`, the content database and `content-src/`, migrations, `audio-src/`, the A1 tooling, `package.json` dependencies.

## 9. Acceptance criteria

1. One voice at a time; a new request interrupts; sequences ordered and cancelled together; stop on screen exit, background, lock, child change and master off.
2. **No automatic resume** after any interruption, in tests, and **T7, T8, T9 3 of 3 valid on the owner's phone with the production manager**.
3. A failing or missing clip is silent, never blocks, and is hidden after two failures.
4. Master overrides narration, characters and effects; each of the three works alone; automatic narration defaults to off and is suppressed with a screen reader.
5. Settings persist per child in `child_settings`, survive restart, apply on switching child, and a child with no stored values gets the defaults; no migration; no volume slider.
6. Parent area only, behind the grown-up check; Sound screen accessible, both languages (Marathi flagged unreviewed).
7. The start-up path has no audio (test); only `expoEngine.ts` imports `expo-audio` (lint and test); developer panel absent from normal bundles; seeded assets still `planned`, registry still empty.
8. All automated checks green: typecheck, lint, format, every test suite, content and audio checks, Android and iOS exports with bundle guards.
9. The A2 report lists files, tests, device results by evidence level, and every gap (iOS, one phone, speech clarity, latency budgets). **A2 does not start A3.**

## 10. Risks

| Risk | Mitigation |
|---|---|
| The library resumes after an interruption on another phone or Android version | S1 guard plus tests with a resuming fake; S2 and S3 ready; S4 and S5 only with the owner |
| iOS behaviour differs (silent switch, interruption end, session release) | Stated gap; no iOS claim; configuration matches the approved D5; verified when an iOS build is possible |
| A settings screen that controls nothing audible confuses a parent | Decision Q2 below (visibility until clips exist) |
| Audio focus not released promptly, so a parent's music stays quiet | Measured in the panel; a fix before A3 if seen |
| Marathi settings wording is wrong or stiff | Flagged unreviewed; native-speaker review before release; no claim of review |
| Pulling audio into start-up | Lazy loading, a start-up test, bundle measurement |
| Child-switch race (settings of the previous child applied) | The manager takes a settings snapshot per child id and stops on change; tested with two children |

## 11. Decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| Q1 | Include the presentational `SpeakerButton` in A2 (not placed on lesson screens) as the parent plan says? | **Yes**: A3 then only places it. |
| Q2 | Show the parent Sound screen entry now, or only when at least one approved clip exists (or developer tools are on)? | **Hide the entry until a clip exists**; the screen, storage and tests are complete in A2 and the entry appears automatically in A3. Avoids a switch that controls nothing. If you prefer it visible now, say so. |
| Q3 | Where does the per-child Sound screen live? | A **separate screen** with child chips (one place for all children), not inside the profile editor. |
| Q4 | Keep the A0 prototype until A2 is accepted, then delete it in a separate commit? | **Yes.** |
| Q5 | The A2 panel repeats T7, T8, T9 (3 of 3 each) on the production manager as a condition of accepting A2. | **Yes**: the requirement is mandatory and now applies to the production code. |
| Q6 | Release audio focus after each clip (music returns promptly), observed on the phone, not instrumented. | **Yes.** |
| Q7 | Confirm no new dependency, no library patch and no `mixWithOthers`; any of those stays a separate approval if S1 fails somewhere. | **Confirm.** |

**Stopping here. A2 is not authorised. Waiting for the owner's review and explicit approval.**
