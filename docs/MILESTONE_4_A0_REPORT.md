# M4 phase A0 report: audio device and playback spike

> **Cleanup note (2026-12-04, A94):** the A0 prototype code (panel, guarded-player prototype and its tests) was removed from the working tree after A2 and A3 acceptance. This report and its evidence are unchanged; the code remains in git history (last present at commit `3b60602`). The seven tone files are kept because the A2 and A3 developer panels use them.

Status: **A0 implemented, automatically tested and run on the owner's phone; the owner has NOT yet formally confirmed the no-auto-resume requirement (the A0 acceptance gate, section 5).** Results are labelled by evidence level in section 4 (E = I read the report text; O = stated by the owner without a report text). **A1 is planned only; it needs the owner's explicit A0 confirmation and then separate implementation approval.**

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

## 4. Device results

**Evidence levels, stated plainly.** (E) = evidenced by a report text I received and read. (O) = **stated by the owner ("all pass", 2026-12-03) without a report text**, so I
cannot give numbers or logs for it. Nothing marked (O) is independently verified by me.

| Test | Result | Evidence |
|---|---|---|
| T1 latency, preloaded | (O) pass; **no latency series was shared** | Only single plays in the logs: 106.6, 132.6, 168.6 ms from request to "playing" (E), on a newly created player with the 20 s clip; consistent with the provisional budgets (200 / 400 ms) but **not a 20-tap series** |
| T2 latency, cold | (O) pass; no series shared | as above |
| T3 rapid taps | (O) pass | none |
| T4 replay | (O) pass | none |
| T5 ducking | (O) pass | none (what was observed about the music was not described) |
| T6 restore after clip | (O) pass | none (no timing given) |
| **T7 call, no resume (3/3)** | **1 pass (E)**: interrupted at 2.44 s, S1 applied, 0 unrequested sounds in the 60 s watch. **(O): all three passes** | Report 20:45 (E) |
| **T8 alarm, no resume (3/3)** | **(O) pass, 3/3** | none |
| **T9 other app, no resume (3/3)** | **(O) pass, 3/3** | none |
| T10 notification | (O) pass | none |
| T11 headphones disconnected | (O) pass, or not tested if no headphones | none |
| T12 background and lock | (O) pass; background handling also seen in (E) logs: every background event was handled by the guard | logs |
| T13 leaving the panel | (O) pass | none |
| T14 airplane mode | (O) pass | none |
| T15 200 plays | (O) pass; no drift numbers shared | none |
| T16 normal builds untouched | **PASS** (E, CI and local export, section 2) | CI |
| T17 library facts | **Partly (E)**, see below | logs |
| T18 strategy comparison | S1 only was run; S2 and S3 were not needed. "none" (baseline) was not run | |
| T19 iOS items | NOT TESTABLE (no Mac or Apple account known) | |

### Library facts observed on the phone (T17, from the logs, E)

- When something took the audio (a call arriving), the library reported `playing=false`, `state=ready`, `control=paused` for our player **without our having asked**: that is the signal the guard keys on, and it arrived within about 6 ms of the pause (log 20:43:55.397 to .403 for the guard's reaction).
- After S1 cleared the source, the library reported `state=ended` and then `finished=true` with time 0. **The manager must not treat that "finished" as a normal clip finishing** (the prototype ignores it because it knows it just interrupted).
- On starting a clip the library emits several duplicate status events (idle, buffering, ready/playing).
- Background and active app-state changes arrive in rapid pairs when the call UI appears (for example 20:43:59.264 and .820): the guard handled each.
- **In no log was there a `playing=true` event nobody requested.** The library did not auto-resume in the observed runs with S1.
- Not observed (no log shared): the library's own behaviour with strategy "none", so the claim from the source reading that Android resumes by itself after a transient focus loss **remains unconfirmed on the phone**; S1 simply never needed it to be true.

### Mandatory requirement: no automatic resume

**Result as recorded here: S1 is the candidate strategy; the owner's earlier statement was that T7, T8 and T9 each passed 3 of 3.** The only run for which I hold the report is T7 run 1 (E). The strategy is therefore **provisionally selected**; the A2 manager must
re-prove it with its own tests, and A3 must re-check it on the phone with real clips.
**The requirement was not weakened**: a run with any flagged unrequested sound is a FAIL by construction. If the owner's three-of-three claim for T8 and T9 is later contradicted by a report, this result is withdrawn.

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

## 5. Conclusions, configuration for A2, budgets and recommendation

**Audio configuration to carry into A2 (proposed):** `playsInSilentMode: false`, `interruptionMode: 'duckOthers'`, `shouldPlayInBackground: false` (the configuration used in all runs); one reusable player;
the **S1 guard**: any pause the manager did not request is an interruption, so pause, clear the source (`replace(null)`), cancel the queue, do not touch the player again until the child's next tap; app backgrounding handled the same way;
a "finished" event for a cleared source is ignored; a play request while a clip plays simply replaces the source. S2 and S3 stay available as fallbacks if a later phone or Android version shows a resume.

**Budgets:** the provisional tap-to-sound budgets (200 ms preloaded, 400 ms cold) are **not contradicted** by the three single samples (107 to 169 ms), but **no proper series was shared, so they are not confirmed**; fix them in A3 with real clips and a numbered series.
Output latency (the phone's own delay) is not measured by this panel.

**Open gaps carried forward:** iOS (silent switch, session release, interruption resume, route change; no Mac or Apple account known); one phone and one Android version (36); native memory in the 200-play test not measured; T1 to T6, T10 to T15 rest on the owner's statement without logs.
Speech intelligibility under ducking can only be judged with real voice clips (A3).

### New evidence: two screenshots of the panel (owner, 9:32 pm), read by me (E)

- With **T7** selected and strategy **S1**: the panel shows "**T7 S1 passes in a row 3 / 3**".
- With **T8** selected and strategy **S1**: "**T8 S1 passes in a row 3 / 3**".
- Both screenshots show the latest outcome line "**PASS recorded for T9 with S1 (unrequested sounds: 0)**", so a T9 run with S1 also passed most recently.
- **Not visible:** the T9 count of passes in a row (the T9 chip was not selected), and the report text itself (run records, logs). A screenshot of the panel with **T9** selected, or the shared report, would show it.

**Third screenshot (owner, 9:39 pm), with T9 selected and strategy S1: "T9 S1 passes in a row 3 / 3"** (and the line "PASS recorded for T9 with S1 (unrequested sounds: 0)").

**So the panel's own counters, read from screenshots (E), showed T7 3/3, T8 3/3 and T9 3/3 with strategy S1. CORRECTION: the full report later showed that one T9 run in that counter was invalid (see below), so T9 has 2 valid passes.** What the screenshots do not show: the individual run records and logs of T7 runs 2 and 3, T8 and T9 (only the counters), so the per-run detail remains unseen by me. **The owner's explicit confirmation of the gate is still to be given;** it is not inferred from this.

### The full report from the phone (21:42, S1): read in detail (E), and a correction

The owner shared the whole report text (9 recorded runs, 228 log lines). I checked every recorded run against the log, not only the counters.

| Run | Started | Tone interrupted at | Interruption over pressed | Result recorded | Valid? |
|---|---|---|---|---|---|
| T7 #1 | 20:56:26 | 4.20 s | 20:56:37 | 20:57:39 PASS | **valid** |
| T7 #2 | 20:58:03 | 5.82 s | 20:58:19 | 20:59:21 PASS | **valid** |
| T7 #3 | 20:59:29 | 4.69 s | 20:59:41 | 21:00:43 PASS | **valid** |
| T8 #1 | 21:00:52 | 3.41 s | 21:01:00 | 21:02:02 PASS | **valid** |
| T8 #2 | 21:02:25 | 1.77 s | 21:02:30 | 21:03:32 PASS | **valid** |
| T8 #3 | 21:03:52 | 2.41 s | 21:03:59 | 21:05:01 PASS | **valid** |
| **T9 #1** | 21:05:30 (started as **T8**) | **never**: the tone played the full 20 s | 21:06:04 | 21:29:55 PASS (recorded as **T9**) | **INVALID** |
| T9 #2 | 21:36:34 | 2.59 s | 21:36:45 | 21:37:48 PASS | **valid** |
| T9 #3 | 21:38:38 | 5.66 s | 21:38:48 | 21:39:51 PASS | **valid** |

**Finding: the panel's "T9 3/3" counter includes one invalid run, so T9 has only 2 valid passes.** What happened on the invalid run: it was started as a T8 test, the tone finished untouched (no interruption), the owner pressed "Interruption is over", then left the app for about 23 minutes (the 60 s watch timer runs in JavaScript and was suspended while the app was in the background), changed the test chip to T9, and the watch ended at 21:29:55. Two tool flaws combined to turn this into a recorded "T9 PASS":
(1) the run was recorded under the test chip selected at the END, not the one it started with; (2) "the app went to the background" was counted as an interruption even when no clip was playing.
So the run should have been INCONCLUSIVE and was not.

**Fixed in the panel (developer-only, next build):** a run keeps the test, strategy and condition it started with; the test chips are locked while a test is running; and only an interruption of a clip that is actually playing counts (backgrounding while nothing plays is logged as "not an interruption of a test"). Three tests cover it.

What the log confirms for the valid runs (E):
- Every interruption was detected as "the player stopped without being asked to" (`playing=false`, `control=paused`) within 0.6 to 5.8 s of the start, and the guard applied S1 in **7 to 9 ms**.
- **There is no "UNREQUESTED PLAYBACK" flag and no `playing=true` event after any interruption**, in any run, including the 60 s watches.
- Each interruption was followed by the library's `state=ended` / `finished=true` for the cleared source (to be ignored by the manager).
- Latency from request to "playing" (JavaScript-visible, one sample per run, a 20 s clip on the kept player): 155.1, 115.7, 111.3, 117.7, 112.9, 105.7, 135.6, 197.1, 104.5 ms: **n=9, median 115.7, worst 197.1 ms**. Informational only (not a numbered T1 series); all under the provisional 400 ms, and the worst just under the 200 ms preloaded budget.
- T1 to T6 and T10 to T15 left **no runs, series or numbered results in this report** (the earlier "all pass" statement for them stays at evidence level O).

**Gate evidence, honestly counted:** T7 **3/3 valid**, T8 **3/3 valid**, T9 **2/3 valid** (S1 for all). One more valid T9 run, ideally three on the fixed build, is needed before the gate evidence is complete. The owner has not confirmed the gate.

### A0 acceptance gate (owner's rule)

The owner must **explicitly confirm** the no-auto-resume requirement before A1 implementation. The required evidence is **T7 (call), T8 (alarm) and T9 (other app) each 3 of 3, all with the same selected strategy.**
**This confirmation is not inferred from this report or any status.** What this report holds: one T7 run with S1 read from a report text (pass); the rest is the owner's earlier statement without report text. Until the owner confirms the gate against that evidence, A0 is **not accepted**.

### Owner's acceptance of A0 (2026-12-03)

The owner accepted A0 explicitly, in these words: **"I accept A0 with T9 at 2 valid passes plus one invalid run, and I authorise A1 implementation."**
The gate was therefore accepted by the owner on the evidence above (T7 3/3 valid, T8 3/3 valid, T9 2 valid plus one invalid, S1, no unrequested sound), **not** because T9 reached 3/3. A1 only is authorised.

### Go or no-go for A1

**Recommendation: GO for A1 (asset tooling and manifest), conditional on the owner's explicit confirmation of the gate above.** Reasons: the mandatory requirement is met with the simplest strategy (S1), no new dependency or patch is needed (so S4 and S5 were not triggered), and A1 is independent of playback (it needs no recordings).
The caveats are the unlogged results listed above; if the owner wants them firm, send the report text for T8, T9 and the quick tests and I will fold it in. **A1 does not start without the owner's separate approval.**
