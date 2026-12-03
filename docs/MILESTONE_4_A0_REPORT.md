# M4 phase A0 report: audio device and playback spike

Status: **implemented and automatically tested; device tests NOT yet run.** This report is completed from the owner's runs on the phone
(test list T1 to T19 in `docs/MILESTONE_4_A0_PLAN.md`). **No result in section 4 may be assumed until the owner has run it.** A1 is not started.

## 1. What was implemented (developer-only)

| File | What |
|---|---|
| `src/dev/spikes/AudioA0Check.tsx` | The A0 panel in Developer tools. Marker `AUDIO_A0_PANEL`. |
| `src/dev/spikes/audioA0/guardedPlayer.ts` | A prototype of the manager's interruption guard with strategies **none** (baseline), **S1**, **S2**, **S3**. **S4 is not implemented** (needs the owner's separate approval). |
| `src/dev/spikes/audioA0/{eventLog,results,stats}.ts` | The timestamped log, recorded runs and the report text, latency statistics |
| `assets/spikes/spike-a0-tone-*.wav` | Seven synthetic developer tones (six short, one 20 s with a rising beep each second so a resume is easy to hear and place). Not speech, not production audio |
| `__tests__/dev/audioA0.test.ts` | 15 automated tests of the guard and the numbers, on a fake library that resumes after a call like the Android source reads |
| `src/dev/spikes/SpikesScreen.tsx`, `scripts/assert-no-dev-tools.mjs` | The panel is added to the developer screen; the guard now also forbids `AUDIO_A0_PANEL` and `spike-a0-tone` in a normal build |

**Not touched:** every lesson, curriculum, progress, settings, content, i18n, migration and production-audio file. No new dependency. No M5 work.
Audio mode under test (D5): duck other audio, iOS silent switch respected, no background playback.

## 2. Automated verification

- Typecheck, lint and format clean; **37 suites, 436 tests passing** (A0 adds one suite of 15).
- Mutation checks: removing S1's source clearing, or S2/S3's release, makes the no-resume tests fail.
- **Normal bundle:** unchanged at 4,571,235 bytes; the guard passes; it contains no `AUDIO_A0_PANEL` and no `spike-a0-tone`, and none of the seven tone files (checked by content hash).
  **Developer bundle:** contains the panel marker, the tone names and all seven tone files (control).
- On the fake library: the baseline (no strategy) is flagged as a failure when the library resumes; S1, S2 and S3 each prevent it; a clip finishing, a stop and a replace are never treated as interruptions; backgrounding and closing the panel leave nothing registered to play.
  **This is not evidence about the real library.** The real answer comes only from the phone.

## 3. How the owner runs it (on the developer-tools APK)

1. Open **Developer tools**, then the **Audio A0** section. It starts with strategy **S1**; you can pick **none** (baseline: shows what the library does by itself), S1, S2 or S3.
2. **T1/T2:** tap *Play short, preloaded* about 20 times, then *Play short, cold* about 20 times; the median, 95th percentile and worst are shown. Repeat once with the condition set to *airplane* (T14).
3. **T3 to T6:** *Rapid x10*, *Replay (long)*, and *Duck test: 5 clips* while another app plays music (note whether the music is lowered and how fast it returns).
4. **T7 to T13:** choose the test, press **Start test** (a 20 s tone plays), then within about 10 seconds cause the interruption: an incoming call (T7), an alarm (T8), another app starting music (T9), a notification sound (T10), headphones disconnected (T11), Home or screen lock (T12), leaving the panel (T13). When it is over (call ended, alarm dismissed, music stopped) press **Interruption is over** and do nothing for 60 seconds; **the result is recorded for you** (PASS, FAIL, or INCONCLUSIVE if the tone was never interrupted). **A sound nobody asked for turns the counter red and makes the run a FAIL.** Three passes in a row are needed for each of T7, T8 and T9 with one strategy.
5. **T15:** *Run 200 plays* (about a minute).
6. Press **Share report** and send the text.

## 4. Device results (to be filled in from the owner's runs; nothing here is assumed)

| Test | Result | Evidence |
|---|---|---|
| T1 latency, preloaded | pending | |
| T2 latency, cold | pending | |
| T3 rapid taps | pending | |
| T4 replay | pending | |
| T5 ducking | pending | |
| T6 restore after clip | pending | |
| **T7 call, no resume (3/3)** | pending | |
| **T8 alarm, no resume (3/3)** | pending | |
| **T9 other app, no resume (3/3)** | pending | |
| T10 notification (informational) | pending | |
| T11 headphones disconnected | pending | |
| T12 background and lock | pending | |
| T13 leaving the panel | pending | |
| T14 airplane mode | pending | |
| T15 200 plays | pending | |
| T16 normal builds untouched | **PASS** (section 2); the first-screen and Learn-tap numbers still to be re-read on the phone | CI and local export |
| T17 library facts | pending | |
| T18 strategy comparison | pending | |
| T19 iOS items | NOT TESTABLE (no Mac or Apple account known) | |

### Mandatory requirement: no automatic resume

**Not yet determined.** Rule: 3 of 3 passes each for T7, T8 and T9 with the same strategy. If no strategy meets it (S1 to S3), the report will state the limitation and propose an
alternative (S5), and **nothing will be patched or replaced without the owner's approval.** The requirement is not weakened.

### First report from the phone (20:08, S1): inconclusive, and a defect found in the tool

What it showed (Android 36, the OnePlus phone):
- The app going to the background was detected and handled by the guard (log: "INTERRUPTED (app went to background); strategy S1").
- One 20 s tone played from a **new player: 110 ms from the request to the player reporting "playing"** (19.096 to 19.206), with the clock then advancing normally (to at least 18 s), and no errors. This is one informational sample, not a numbered test.
- The library reports several duplicate status events at the start (idle, buffering, then playing).

What it did **not** contain: **no recorded test run, no latency series, and no interruption test**, so **no requirement result**.
The report was also **cut off** (about 20 s into the clip) because the log wrote a line for every 100 ms status update, making the report far too long to send.

**Tool defect, fixed in the A0 panel (developer-only):** the log now records state changes, a short tick every 5 s while playing, and "playing after N ms" for every play; the report keeps the latest 250 entries.
Three tests cover it. The device tests T1 to T19 must be run again with the new build; nothing from this first report counts toward the results table below.

### Second report from the phone (20:26, S1): an interruption was detected and handled, but nothing was recorded

Reading the log (not assuming):
- A 20 s tone was requested at 20:24:01.500 and the player reported "playing" **132.6 ms** later.
- At **20:24:02.722, 0.97 s into the clip**, the player stopped without being asked (state "ready", control "paused"). The guard **detected it** ("the player stopped without being asked to"), applied **S1** (pause, clear the source, keep the player), and the player then reported "ended" (an artifact of clearing the source, correctly not treated as a normal finish).
- After that, **no "UNREQUESTED PLAYBACK" flag and no `playing=true` status** appears in the rest of the log (to 20:24:40), and the app moved between background and active several times (the owner dealing with the interruption).
- **What the log cannot say:** what caused the pause (the panel does not record it; a call arriving about one second after Play fits), when the interruption ended, and whether the 60 s watch ran after it ended. **No result was recorded** (none in "Recorded runs"), so **this does not count as a T7 pass**.

**Tool flaw found:** the 60 s watch started when the tone started, not when the interruption ended, and the owner had to judge and record PASS or FAIL by hand. That made the test easy to run wrongly.
**Fixed (developer-only):** the test is now guided: choose the test, **Start test** (tone plays), cause the interruption, press **"Interruption is over"**, do nothing for 60 s, and the panel **records the result itself** from the log: FAIL if any sound nobody asked for was flagged, PASS if the tone was interrupted and nothing came back, INCONCLUSIVE (not counted) if the tone was never interrupted. Manual recording stays as a fallback. Two tests cover the verdict.

## 5. To be completed after the device runs

Library facts (T17), the audio configuration recommended for A2, the confirmed or revised latency budgets, the iOS open gap, and a **go or no-go recommendation for A1**. Then the owner decides separately on A1.
