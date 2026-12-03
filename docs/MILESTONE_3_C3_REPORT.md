# Milestone 3, checkpoint C3: lesson screens and player

Scope (approved): safely connect the content database to app start-up; a lesson list showing only available
lessons; a lesson player on the existing engine; `ItemVisual` with designed placeholders and no emoji; the Learn
button; progress saved after every step; automatic resume; never advancing when a save fails; tests; device
instructions. **No audio, character animation, games, rewards, tracing or Home redesign.**

## 1. Plan review against C1 and C2: conflicts found and how they were resolved

The plan matched the approved scope. These were the points where existing code or earlier decisions needed
a small adjustment (all done, none changes a C1/C2 rule):

1. **The existing `Stars` component drew an emoji (⭐)**, against the no-emoji rule. It now draws a plain text
   glyph (★). Same component, same test, no emoji. (It was not used by any screen before.)
2. **Jest cannot load a `.db` file**, and start-up now reaches the bundled content database. `package.json` gains
   a `moduleNameMapper` for `.db` pointing at a one-line stub (`test-support/fileStub.js`).
3. **`_layout.tsx`** (production) gets one line: a start-up hook. Nothing renders from content there.
4. **The bundle guard flips.** The temporary developer-only marker for the content database is removed, and a normal
   build is now *required* to contain the production database (recognised by its content, not its name).
5. **Opening a completed lesson shows its result first.** Starting the lesson immediately would have counted a
   replay (a new attempt) every time a child merely looked at a finished lesson.
6. **`shell.foundationNote`** (the placeholder) is removed together with its button replacement; no test used it.
7. **Content follows the interface language.** English has no content database, so English shows "Lessons in this
   language are not ready yet" (existing wording), not an error.
8. **Start-up cost** (found while measuring, see section 5): fixed within C3 by loading the content code lazily.

## 2. What was built

- **Start-up integration:** `src/data/content/useContent.ts` (the real content store) and
  `src/features/lessons/useContentStartup.ts`, called from the root layout once the saved data is ready. Failure only
  sets an error state: profiles are never blocked (tested).
- **`ItemVisual`** (`src/ui/components/`): symbol tile, colour swatch, illustration, or the designed placeholder tile
  (no text, no emoji; accepts approved artwork as a prop).
- **Lesson list** and **lesson player** in `src/features/lessons/`, five step views (welcome, flashcards, explore,
  questions, completion), routes in `src/app/(child)/lessons/`, the Learn button on the child shell.
- **Strings:** typed Marathi and English keys. All Marathi wording and educational content is **marked for native-speaker
  review**: `docs/review-needed.md`.
- **Docs:** `lessons.md`, `content-db.md`, `architecture.md`, `review-needed.md`, `decisions.md`, `HANDOFF.md`.

## 3. Results

**Automated (sandbox)**
- `npm run check`: typecheck, lint (no warnings), formatting and **30 suites / 365 tests, all passing** (C2 closed at
  25 / 329: +5 suites, +36 tests). Existing tests were not changed.
- The new tests play whole lessons through the real screens with the real engine, content and saving code:
  full lesson to completion; saving after each step; wrong tap fades the answer and the lesson still finishes;
  **a failed save keeps the finished step on screen and a retry then works**; a double press saves once; resume
  at the saved step with one attempt; a completed lesson shows its stars and a replay starts only on request; a worse
  replay never lowers the best stars; hidden lessons are not found even by address; no active child; content failure
  and loading states; Marathi screens; **no emoji** in any string or UI file; the Learn button; a content failure
  not blocking the child screen; start-up loading, language change, failure and retry.
- **Breakage check:** the new code was broken on purpose 8 ways (list shows unavailable lessons; a failed save still
  advances; a completed lesson replays automatically; no double-press guard; content never loaded at start-up; a wrong
  answer stays tappable; stars become an emoji; the content code imported at the top of a start-up file). All caught.
  Two weaknesses in my own tests were found and fixed this way.
- **Builds:** normal Android and iOS bundles build, contain no developer tools or fixtures, and **do** contain the
  content database (the guard fails if it is missing, and fails a bundle with developer tools: both controls checked).
  `content:check` passes.

**Device-tested:** nothing new yet: pending your run (section 4).

**Not verified**
- Anything about the lesson screens on a phone (layout at large text size, tap comfort, the Devanagari tiles, speed).
- Start-up time with the content code in the bundle (see section 5).
- iOS native; a low-end phone.
- The Marathi wording and educational content (unreviewed by design).

## 4. Device verification (Android)

Get the APK: GitHub Actions, "Android APK", run with *Include the developer-only compatibility screen* ticked (a
build was started). Install it. You need at least one child profile (Parent area).

1. **Learn button.** On the child screen tap **शिका** (or Learn). The lesson list opens.
2. **Only available lessons.** You should see स्वर, व्यंजने, अंक and रंग only: 14 lessons. No fruits, vegetables,
   vehicles, birds or animals, and nothing greyed, locked or marked.
3. **Play one.** Open **स्वर १**. Check: welcome, flashcards with large letters, the explore grid (touch each tile), then
   questions. On a question tap a wrong answer (it fades, "try again" appears), then the right one ("right, well
   done", then Next). Finish. Expect stars and an encouraging message only. Everything is silent, with no "pending"
   labels and no emoji.
4. **Resume.** Open another lesson, get to the questions, then **force-close** the app. Reopen, tap Learn, open the same
   lesson: it continues at the same step, not the beginning.
5. **Stars and replay.** Back on the list the finished lesson shows its stars. Open it again: it shows "your best stars"
   and a **Play again** button; nothing restarts until you tap it.
6. **Colours.** Open **रंग १**: solid colour tiles. Check that white (पांढरा, in रंग २) is visible against the background.
7. **Two children.** Choose the other child (the profile button): the list shows no stars for them; the first child's stay.
8. **Offline.** Turn on airplane mode and play a lesson: nothing changes.
9. **Large text.** Set the phone's text size to the largest and open a lesson: nothing should be cut off or overlap.
10. **Start-up.** For three cold starts (force-close, then open) open **Developer tools** and note **"App code loaded → first
    screen"** (it was 55 to 61 ms before the lessons existed). Also note, roughly, how long the lesson list takes to
    appear the first time you tap Learn after a cold start.
11. **Regression.** On the Developer tools screen press **Run C1 checks** and **3 · Check the real user.db upgrade**: still all ✓.
12. Send me any ✗ lines, anything that looked wrong, and the numbers from step 10.

## 4b. Fixes made after the first look on the phone (owner's screenshots)

The owner's screenshots of the first C3 build showed five layout flaws. All are fixed in the next build:

1. **The main button was below the fold** on a question (the letter tile plus three answers filled the screen, and
   "पुढे" was half hidden behind the phone's bottom bar). The lesson screens now have a fixed footer for the one
   button that moves the lesson on; only the step itself scrolls, and only if it must. The question tile is also
   drawn smaller on a short screen. Tests check the button is never inside the scrolling part.
2. **Two-word button labels were cut to their first word** ("पुन्हा खेळा" shown as "पुन्हा", "सुरू करा" as "सुरू"),
   centred exactly: the label's box was sized from its text. The label now spans the full width of its button.
   The cause of the original intermittent fault is not proven, so this is a fix for the pattern: **please confirm on the new build**.
3. **Buttons were narrow in places** (the question's Next button): footer buttons are now full width.
4. **The star row sat at the left edge**: now centred.
5. **Letters were different sizes** (क्ष, ज्ञ, अं, अः much smaller than क or अ) because size was chosen by counting code
   points. It is now chosen by counting letters as a reader sees them: every single letter is the same size and only
   two-letter symbols such as १० are smaller.

## 5. Risks and findings

- **Production bundle size and start-up.** Content brings the schema library into the app: the Android bytecode grew from
  3.75 MB (C2) to 4.56 MB (+21%, +146 modules), and 3.73 MB at Milestone 2. In Node, importing the library takes about 81 ms and
  building the curriculum schemas about 87 ms; a phone is slower. Expo's bundler evaluates every top-level import when the app
  starts (inline requires are off), so left alone this would have landed *inside* the first-screen time. **Fix (done):** the
  content code is loaded inside the start-up effect (after the first screen) and when the lesson routes first open, and a
  test fails if a start-up file imports it again. Whether the first-screen time is unchanged on your phone is step 10.
- **Artwork is not wired to the screens yet.** Approving artwork in the content makes a lesson available, but nothing yet maps
  an approved asset id to its image file, so such a lesson would show placeholder tiles. Until C4 builds that lookup,
  **do not mark any illustration approved.** (No artwork exists yet, so this cannot happen by accident.)
- The weak spots listed under "Not verified" above.

## 6. Changed files

New: `src/features/lessons/` (LessonListScreen, LessonPlayerScreen, useLessonPlayer, useContentStartup, five step views),
`src/app/(child)/lessons/{index,[lessonId]}.tsx`, `src/data/content/useContent.ts`, `src/ui/components/ItemVisual.tsx`,
`test-support/fileStub.js`, `__tests__/features/` (3 files), `__tests__/ui/{itemVisual,noEmoji}`, `docs/review-needed.md`,
this report. Changed: `src/app/(child)/index.tsx` (Learn button), `src/app/_layout.tsx` (start-up hook),
`src/ui/components/Stars.tsx` (no emoji), `src/i18n/packs/{mr-IN,en-IN}.ts` (strings), `package.json` (jest `.db` stub),
`scripts/assert-no-dev-tools.mjs`, and the docs listed above. **Untouched:** migrations, all repositories, the data store,
the domain and the content database and its source.

## 7. Proposed C4: hardening and closing Milestone 3 (needs separate approval)

1. **Measure and budget start-up and lesson-open time** on your phone (cold start, first Learn tap), and fix anything
   over the budget we agree (my suggestion: first screen under one second, lesson list under half a second).
2. **Artwork readiness:** the asset-id-to-image lookup (a registry of approved files), wiring it into `ItemVisual` on the
   screens, and a build check that an approved asset is in the registry. Test with a fake approved asset.
3. **Accessibility pass:** screen-reader labels and order, text at the maximum size (tested where possible), contrast
   (including the white swatch), tap sizes, and reduced-motion respect.
4. **Retire the legacy content code and its emoji:** the old `marathi.json`, schema, loader, `BADGE_ICON`, and their tests,
   once nothing uses them (the quiz helpers still used by the new activities stay).
5. **Edge cases:** low storage, a content database that cannot be installed (the child sees the calm error, the parent a clear
   one), interrupted first install, changing language while lessons are open.
6. **iOS:** build a native iOS check if an Apple account or Mac becomes available; otherwise record it as an open gap.
7. **Milestone 3 close-out report:** the review checklist for the native-speaker and educator reviews, and what is and
   is not verified, ready for your acceptance.
Exclusions stay: audio, characters, games, rewards, tracing, Home redesign.
