# Start-up time investigation: the 33,338 ms reading

Question: during the C2 device check the developer screen read "App code loaded → first screen"
**33,338 ms** (61 ms in Milestone 0, 55 ms on the next launch). Which stages contribute, is it a first-install
effect, and is it developer-build overhead or real start-up latency? **No code was changed.**

## Verdict

- **It is one unexplained outlier, not a reproducible slowdown of the app.** The next launch read 55 ms on the
  same install, in line with Milestone 0's 61 ms.
- **It is not Metro or a dev server.** The APK is a release build (`assembleRelease`, JavaScript compiled to
  Hermes bytecode, no dev server). It is also not the developer-tools code: that screen loads only when you open
  it (the `require` sits inside the route component), so it is not on the start-up path.
- **It is not caused by C1 or C2.** The production bundle did not change in C1, and C2 adds 4 modules (+24 KB, 0.6%).
- **The cause is not proven.** The timer includes a wait for the native side, so a stall outside our JavaScript
  (the app starting in the background, or the phone being busy) fits the evidence best. Settling it needs per-launch
  evidence from the phone (a protocol and optional instrumentation are proposed below).

## What the timer measures, stage by stage

`moduleLoadedMs` is read when `startup.ts` is first evaluated (it is imported by `_layout.tsx`).
`firstRenderMs` is read in the root layout's first effect. The timer covers only the middle of the launch:

| # | Stage | In the timer? | Notes |
|---|---|---|---|
| 1 | Tap, process start, Application start, native libraries, Hermes created | No | Not measurable from JavaScript. Android's own "Displayed" time covers it |
| 2 | JavaScript bundle loaded (3.7 MB Hermes bytecode) and modules evaluated up to `startup.ts` | No | |
| 3 | The rest of module evaluation (other routes, libraries) | **Yes** | Production code only: developer screens are not loaded here |
| 4 | **Waiting for the native side to start the React surface** (the Activity and its view) | **Yes** | In the new architecture the JavaScript can be loaded before the screen is ready. A launch in the background, or a slow native start, shows up as time here |
| 5 | First React render: router builds the route tree, root layout renders and commits, first effect runs | **Yes** (ends the timer) | |
| 6 | Font loading, opening `user.db`, migrations, first real screen | No | All after the timer, and asynchronous. Migration 2 is about 0.2 ms (Node, in memory) |

So the timer is *not* pure JavaScript cost: stage 4 is a wait that our code does not control.

## Measurements

| What | Value | Where measured |
|---|---|---|
| Milestone 0 reading | 61 ms | owner's phone (OnePlus CPH2573, Android 36, Hermes, new architecture) |
| C2 check, launch in question | **33,338 ms** | owner's phone, 3:04 |
| Next launch | **55 ms** | owner's phone, 3:09 |
| Production bundle at Milestone 2 | 1,559 modules, 3,730,971 bytes | sandbox, `expo export` |
| Production bundle after C1 | 1,559 modules, 3,730,971 bytes (identical, as designed: content is not wired in) | sandbox |
| Production bundle after C2 | 1,563 modules, 3,754,855 bytes (+4 modules, +23,884 bytes, +0.64%) | sandbox |
| Migration 2 on an existing database | median 0.17 ms, max 1.28 ms | sandbox, Node SQLite, 30 runs. Order of magnitude only |
| Content load (not in start-up) | 33 to 89 ms | owner's phone, C1 checks |

Method note: a first attempt using separate git worktrees produced wrong bundle sizes (it bundled an older source
tree). Those numbers were discarded and the figures above were measured by checking out each commit in the
main checkout.

## First installation versus later launches

Not settled by the data. What is known: the 33,338 ms launch was *not* the first run of the C2 APK (the Write
button had already been used and the app force-closed before the verification run). What is not known: when that
APK was installed relative to the launch, and whether the phone was busy (a music app was running). Effects that
could slow a launch soon after an install (the Android runtime still compiling the app in the background) would
not recur on later launches, which matches one slow launch followed by a normal one, but this is unproven.

## Hypotheses, ranked

| # | Hypothesis | For | Against | Discriminator |
|---|---|---|---|---|
| 1 | The app process started in the background and was brought to the front about 33 s later (stage 4) | Gap far larger than any compute; the timer includes this wait | Force-close and reopen should start in the foreground | Record the app's foreground state (`AppState`) at module load and at first render |
| 2 | The phone was busy (background compilation after install, another app, thermal limits) | One slow, one normal launch | No load figures recorded | Repeat launches under the same conditions; Android's own launch time |
| 3 | A slow launch right after an install | Plausible after an update | The launch was not the first | A clean uninstall, install, first launch test |
| 4 | Our JavaScript got slower | none | The next launch was 55 ms; the bundle is unchanged since Milestone 2 apart from +0.6% | Would reproduce on every launch |
| 5 | The timer is wrong | `performance.now()` can be misleading on some phones | Hermes uses a monotonic clock that does not run during deep sleep | A second clock (`Date.now()`) alongside |

## Recommendations (nothing changed yet)

1. **Do not change code for this now, and do not treat it as a C3 blocker unless it reproduces.** One outlier
   with a normal launch straight after it is not a regression.
2. **Run this protocol on the phone** (about ten minutes, no computer). For each launch, note the figure on
   Developer tools → "App code loaded → first screen", and screen-record the tap so the time to the first picture
   can be counted from the video:
   - A: uninstall, install the APK, open it straight away (the first launch after an install).
   - B: force-stop and open again, three times.
   - C: restart the phone, wait one minute, open the app.
   - D: with a music or video app playing, force-stop and open the app.
   - E: leave the app in the background for ten minutes, then open it.
3. **Optional diagnostic instrumentation (needs your approval, developer-only, no production edits).** Extend
   `src/dev/spikes/startup.ts`, which `_layout.tsx` already imports, to also record: the wall-clock time of the
   launch; `AppState` at module load, at first render and at every change in between; the time the data store
   becomes ready; and to keep the last ten launches so they can be compared. This tests hypothesis 1 directly.
4. **For C3 (planned either way):** keep content loading off the first-screen path (already in the plan), and
   add a start-up measurement as an acceptance check, with a budget agreed with you (for example a first
   screen in under one second on this phone).
5. **Later, not now:** the release build still includes `expo-dev-client` (it is in `app.json`). It does nothing
   in a release build but is not needed in a shipped app; consider a production profile without it before release.
