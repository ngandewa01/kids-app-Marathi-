# M4 phase A0 plan: audio device and playback spike

Status: **plan APPROVED by the owner (test scope, T1 to T19, the developer-only synthetic tone, report format and acceptance criteria). A0 is NOT yet authorised to start:**
Milestone 3 is "implemented, acceptance pending". **Update 2026-12-03: the owner accepted Milestone 3, so A0 implementation was authorised; A0 was implemented and run (see `MILESTONE_4_A0_REPORT.md`); the owner's formal confirmation of the mandatory gate is still to be given.** A1 and later phases need separate approval.
Parent plan: `docs/MILESTONE_4_PLAN.md` (section 15, A0; section 8, audio mode).

## 1. Purpose

Find out, on the owner's real phone, what `expo-audio` does, and **prove that audio never resumes by itself after a call, alarm or other interruption**
(a mandatory requirement, not to be weakened). If the library cannot meet it, report the limitation and propose an alternative.
A0 produces facts, a chosen audio configuration for A2, and a go or no-go for A1.

## 2. Constraints

- **Developer-only.** The spike lives under `src/dev/` and the developer-tools build only, like the earlier spikes. It is guarded out of normal builds.
- **No change to lesson behaviour, the curriculum, progress, the content database, settings, or any production audio.** Nothing from A0 is imported by app code.
- **No production audio.** Only synthetic developer test tones (clearly named, never in a normal build). No speech, no text-to-speech.
- **No new dependency.** If S5 (section 5) becomes necessary, the owner decides before anything is added.
- Stops at the report. A1 is not started.

## 3. What would be built (for approval)

| New (developer-only) | Purpose |
|---|---|
| `src/dev/spikes/AudioA0Check.tsx` | The test panel: buttons, a live event log, results and a copyable report |
| `src/dev/spikes/audioA0/guardedPlayer.ts` | A small prototype of the manager's **interruption guard** (plays one clip, detects any pause it did not request, stops and unloads) and the strategy ladder S1 to S4 as selectable modes |
| `src/dev/spikes/audioA0/{stats.ts, eventLog.ts, report.ts}` | Median, 95th percentile, worst; a timestamped log of every player event; the report text |
| `assets/spikes/spike-a0-tone-short.wav`, `spike-a0-tone-long.wav` | Developer-only tones: a 1.0 s and a **20 s** tone (long enough to trigger a call or alarm during playback), 16 kHz mono 16-bit (about 0.6 MB); generated, labelled synthetic |
| `__tests__/dev/audioA0.test.ts` | Automated tests of the pure parts (statistics, the interruption classifier, the report format) on a fake player |

| Changed | |
|---|---|
| `src/dev/spikes/SpikesScreen.tsx` | adds the A0 panel |
| `scripts/assert-no-dev-tools.mjs` | new marker (for example `AUDIO_A0_PANEL`) so the panel and tones cannot reach a normal build |

Not changed: anything under `src/features`, `src/domain`, `src/data`, `src/content`, `content-src/`, `assets/content/`, migrations, i18n, the lesson player.
The existing M0 audio spike is left as is.

## 4. Test environment

- Owner's phone (OnePlus CPH2573, Android 16), the developer-tools APK built from the A0 commit by GitHub Actions.
- A second phone or a way to place a call to the test phone (for T7); the clock/alarm app (T8); a music app and, if available, wired and Bluetooth headphones.
- **iOS cannot be tested** (no Mac or Apple account known). iOS items are listed as not testable and carried as an open gap.
- The tool measures **JavaScript-visible latency** (tap to the player reporting that it is playing), which excludes the phone's own output delay. This limit is stated in the report.

## 5. The no-auto-resume requirement and the strategy ladder

**What the library source shows** (read, to be confirmed by test): on Android a temporary focus loss pauses the player and the library **resumes it when focus returns**; on iOS in
`doNotMix` modes it resumes when the system says the interruption ended; in `duckOthers` mode it only restores volume. See plan section 8.2.

The panel can run any strategy, and the report says which passes. In order:

| Strategy | What the guard does on the first pause it did not request |
|---|---|
| S1 | pause, clear the source, cancel the queue; a fresh player on the next tap |
| S2 | release the player (`remove()`), recreate on the next tap |
| S3 | S2, plus deactivate the audio session on interruption and background |
| S4 | audio mode `mixWithOthers` (no focus held, so nothing to resume); **contradicts ducking (D5), needs the owner's explicit approval before it can be adopted** |
| S5 | if S1 to S3 are not reliable: report the limitation; propose an alternative (a small config-plugin patch to the library, or another audio library); **needs the owner's approval**; nothing is adopted silently |

**Reliable** means: it passed each no-resume test (T7, T8, T9) **three times in a row** on the phone, in the foreground, with the panel left open for 60 seconds after the interruption ended.
**A0 does not pass the requirement by weakening it** (for example by accepting a resume "usually not happening").

## 6. Test cases

Each case is recorded as **PASS / FAIL / NOT TESTABLE**, with the evidence listed. "Log" is the panel's timestamped event log (player status changes, interruptions detected, requests made).

| ID | Test | Steps | Expected result | Evidence |
|---|---|---|---|---|
| T1 | Latency, preloaded clip | Preload the short tone; tap Play 20 times, a few seconds apart | Report median, 95th percentile, worst; compare with the provisional 200 ms | 20 numbers, summary |
| T2 | Latency, cold clip | Release everything; tap Play 20 times (new player each time) | Report as T1; compare with 400 ms | 20 numbers, summary |
| T3 | Replace and rapid taps | Tap Play 10 times in about 2 seconds | Never two sounds at once; the last tap wins | Log; listening note |
| T4 | Replay | Tap Play, then Play again mid-clip | Restarts from the start; no overlap | Log; listening note |
| T5 | Ducking | Start music in another app; play the short tone | Music is lowered (not paused) during the clip | Observation; log of focus behaviour |
| T6 | Restore after the clip | As T5; time the music from the end of the clip | Music returns to full volume promptly (target about 0.5 s) | Stopwatch reading; observation |
| **T7** | **Incoming call, no resume (mandatory)** | Play the 20 s tone; during playback a call arrives; answer or reject; end it; leave the panel open 60 s | The tone stops; **after the call ends nothing plays**; log shows the interruption detected and handled | Log, 3 repeats, per strategy |
| **T8** | **Alarm or timer, no resume (mandatory)** | Set an alarm to ring about 10 s after you start the 20 s tone; dismiss it; wait 60 s | As T7 | Log, 3 repeats |
| **T9** | **Another app starts playing, no resume (mandatory)** | Play the 20 s tone; start music in another app; stop that music; return to the panel; wait 60 s | The tone stops; nothing resumes | Log, 3 repeats |
| T10 | Notification sound (informational) | Play the 20 s tone; send a notification with a sound | Record what happens (ducking, pause); the clip must not resume if paused | Log |
| T11 | Headphones disconnected | Play the 20 s tone on wired or Bluetooth headphones; unplug or disconnect | Playback stops and **does not continue on the speaker**; no resume if reconnected | Log; observation (NOT TESTABLE if no headphones) |
| T12 | Background, lock, return | Play the 20 s tone; press Home; later reopen; repeat with the screen lock | Stops at once; nothing plays on return | Log |
| T13 | Leaving the screen | Play the 20 s tone; leave the panel; return | Stops when the panel closes; nothing plays on return | Log |
| T14 | Airplane mode | Airplane mode on; run T1 (10 taps) | Works the same | Numbers |
| T15 | Repetition | Run 200 plays across 6 clips with a button that loops them | No crash or stall; latency in the last 50 within 20% of the first 50; native memory noted if the owner can run a memory dump, otherwise stated as not measured | Numbers; note |
| T16 | Normal builds untouched | CI: export a normal bundle and run the guard; check the panel marker and tones are absent from it and present in the developer bundle; the existing first-screen and Learn-tap timings in the developer panel are unchanged (74 ms / 65 ms before) | Guard passes both ways | CI output; timings |
| T17 | Library facts | During T7 to T10 the panel records the library's own events (statuses, the order of pause and play) | A written account of what the library does on each interruption on this phone | Event excerpts |
| T18 | Strategy comparison | Repeat T7 to T9 for S1, S2, S3 (and S4 only if the owner approves trying it) | A table of which strategy passes | Results table |
| T19 | iOS items | Silent switch, session release, interruption resume, route change | **NOT TESTABLE**; listed as an open gap | Note |

**Automated checks (CI):** the pure logic (statistics, the interruption classifier, the report format) is tested on a fake player; typecheck, lint, format and the full existing suite stay green; the bundle guard is verified both ways.

## 7. Reports (what A0 will deliver)

**The A0 report** (`docs/MILESTONE_4_A0_REPORT.md`) separates, as in Milestone 3: **implemented, automatically tested, device-tested, not verified.** It contains:

1. **Header:** commit, APK run, phone and Android version, date.
2. **Result table:** T1 to T19, each PASS, FAIL or NOT TESTABLE with a one-line reason.
3. **Measurements:** latency per case: n, median, 95th percentile, worst (ms), and the stated limit of what is measured; the repetition drift; the restore time.
4. **The mandatory requirement:** a clear statement, one of
   - "**No automatic resume is guaranteed** with strategy Sx, 3 of 3 repeats in T7, T8 and T9", with the event log excerpts; or
   - "**The library cannot meet the requirement**", the exact limitation, and the proposed alternative (S5) with its cost, risks and what needs the owner's approval. The requirement is not softened.
5. **Library facts:** what `expo-audio` really does on each interruption (T17), compared with what the source suggested.
6. **Audio configuration recommended for A2:** mode, ducking behaviour, session handling, how the manager detects an interruption.
7. **Budgets:** the provisional latency numbers confirmed or revised.
8. **iOS:** the untested items and the open gap.
9. **Go or no-go for A1**, and anything the owner must decide.
10. **The raw panel report** (copied from the phone) attached.

## 8. Owner's device steps (what you will be asked to do)

1. Install the developer-tools APK; open **Developer tools** and the **Audio A0** panel.
2. Run T1 to T4 (about 10 minutes).
3. Run T5 and T6 with a music app.
4. Run T7 (needs a call), T8 (an alarm) and T9 (music from another app), each three times, for the selected strategy, then repeat for the next strategy if one fails.
5. Run T10 to T14 as you can (headphones are optional).
6. Run T15 once; tap **Copy report** and send it with the results.

## 9. Acceptance criteria for A0

A0 is accepted when **all** hold:

1. T1 to T14 and T17 are recorded (T11 may be NOT TESTABLE without headphones; T19 is NOT TESTABLE).
2. **The mandatory requirement is resolved one way or the other and reported honestly:** a strategy that makes no-auto-resume reliable (3 of 3 in T7, T8, T9), **or** a reported limitation with a proposed alternative. It is never marked passed on a weaker standard.
3. The panel is developer-only: the normal-bundle guard passes and the normal bundle contains no A0 code or tones; first-screen and Learn-tap numbers are unchanged.
4. No lesson, curriculum, progress, settings or production-audio change (the diff touches only the files listed in section 3).
5. All automated checks are green (typecheck, lint, format, tests).
6. The report contains every item in section 7.
7. The owner reviews the report and gives separate approval for A1. **A1 does not start otherwise.**

## 10. Risks of A0 itself

| Risk | Handling |
|---|---|
| Only one phone and one Android version | Stated in the report; results are not generalised |
| A call or alarm is hard to time | The 20 s tone, a countdown in the panel, and three repeats |
| A resume happens only sometimes | Three-of-three rule; the strategy must hold repeatedly |
| iOS cannot be checked | Open gap; the plan relies on code reading and keeps the manager's correctness independent of the library where possible |
| The spike's prototype guard is mistaken for the manager | It lives under `src/dev/`, is named a prototype, and A2 rebuilds it with tests and the production design |
| Latency measured only to "playing" in JavaScript | The limit is stated; the budgets stay provisional |

## 11. Owner clarifications on approval

1. **D6:** the sound-effects setting key stays in the architecture and the effects row stays hidden until production sound effects exist (approved).
2. **S1, S2, S3:** may be investigated and implemented inside the approved A0 spike.
3. **S4 (`mixWithOthers`):** **not to be implemented** without the owner's separate approval.
4. **S5:** if the library cannot satisfy the mandatory no-auto-resume behaviour, **stop and report** the limitation and alternatives. **No patch and no library replacement** without the owner's approval.
5. **No-auto-resume is mandatory: 3 of 3 successful tests** each for calls, alarms and other-app interruptions.
6. **The synthetic tones and every A0 test utility are excluded from normal production builds** (guard checked both ways, as in section 6, T16).
7. **Gates:** A0 implementation is authorised only after the owner explicitly confirms M3 acceptance. A1 does not start automatically: after A0, the complete test report and a go or no-go recommendation are delivered and the owner approves A1 separately.
8. **During A0 there are no production recordings, no lesson integration, no curriculum changes and no M5 work.**

**Waiting for the owner to confirm M3 acceptance. Nothing is implemented until then.**
