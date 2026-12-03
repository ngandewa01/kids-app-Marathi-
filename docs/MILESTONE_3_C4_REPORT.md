# Milestone 3, checkpoint C4: hardening and close-out (report)

Scope was the approved plan (`docs/MILESTONE_3_C4_PLAN.md`): technical hardening only. **No visual redesign, no new
artwork, no change to the lesson flow, grouping, question types or content.** Everything is on branch
`ccr-d65178b3-2vrto8`.

## 1. What was done, by item

| Item | Result | Commit |
|---|---|---|
| D. Legacy code removal (its own commit) | Done | `11cc443` |
| B. Artwork registry and build check | Done | `eb76d15` |
| A. Speed measurement for the agreed budgets | Instrument built; **numbers need your phone** | `eac1bee` |
| C. Accessibility pass | Done in code and tests; **TalkBack and large text need your phone** | `0930a40`, then the final contrast and text-size changes (see below) |
| E. Edge cases | Done | `b4a2042` |
| F. iOS | **Not possible here** (no Mac or Apple account): recorded as an open gap | none |
| G. Close-out documents | This report and `MILESTONE_3_CLOSEOUT.md` | docs commit |
| Roadmap, avatar decision, mockup reference (owner's follow-up) | Done | `6abb6a4` |

### D. Legacy removal (one commit, nothing else in it)

Dependency check before deleting (imports found with a search and the TypeScript compiler):

- `marathi.json`, `load.ts`: imported only by the old schema/Devanagari/domain tests. Removed.
- `schema.ts`: imported only by `load.ts`, `quiz.ts`, `speech.ts` and tests. Removed.
- `speech.ts`: no reader in the app; it modelled emoji items and will be redone with the audio system in M4. **Removed. This was
  not named in the plan** (the plan named `marathi.json`, schema, loader and `BADGE_ICON`); it had to go with `schema.ts`, and nothing used it.
- `BADGE_ICON` (emoji): no reader. Removed. The rest of `progress.ts` stays (it has tests and M6 rewards may reuse it).
- `quiz.ts`: **kept `shuffled` and `starsFor`** (used by the lesson engine); removed the old quiz-round code, which only its own
  tests used.
- Kept: `devanagari.ts` (used by the content build), `packs.ts`.
- Tests: legacy-only tests removed (372 to 359); the chart-word and candra-A checks now run against `content-src`.
  Typecheck, lint, format, tests and the production bundle check pass at that commit alone.

### B. Artwork registry

- `src/ui/artwork/registry.ts` is the only link from an approved asset id to its image. It is **empty**: no artwork is
  approved, no illustration lesson is shown.
- `ItemVisual` looks illustrations up there; an approved asset missing from the registry shows the placeholder (safety net).
- `content:build` and `content:check` (so CI) fail when: an approved asset is not registered; an entry points at a
  different file than the content names; an entry's file does not exist; an entry names an asset no pack approves; or a
  registry line cannot be read.
- Tested with fake assets in temporary folders only. Mutation checks: removing the build check, or the screen lookup, makes a test fail.
- How to add approved art: `docs/content-authoring.md`. **Only owner-approved artwork may be added.**

### A. Speed

- Developer-only. A new "Speed" panel in the developer tools shows: code loaded to the child's home screen (budget under 1000 ms),
  Learn tap to the lessons (under 500 ms), lesson tap to its first step (under 500 ms; each tap is listed, numbers over budget are marked "!").
- It records nothing in a normal build. The panel is guarded out of normal bundles (`LESSON_TIMING_PANEL`, checked present in a
  developer bundle and absent in a normal one).
- **No speed number was measured, because it needs your phone.** So no performance fix was made (the plan says to fix only what exceeds a budget).
- Production bundle: C3 4,562,197 bytes; after legacy removal 4,561,818; final **4,571,235** (+9,038 bytes, +0.20% over C3: the registry, the parent status card and the accessibility labels).
- Limits: the in-app "code loaded" time does not include the phone starting the app; only your one phone has been used.

### C. Accessibility

Fixed (labels, roles, order only, with tests):

- A flashcard now reads as one thing: the letter, its word once shown, and its place ("अ, अननस, 2 / 6"). Before, a screen reader said only "2 / 6".
- A question's prompt is labelled without giving the answer away: a letter is read out; a colour or picture is only called "A colour" / "A picture".
- The result ("Right! Well done!", "Try again") is announced politely; the right answer is marked selected.
- Topics and the lesson and completion titles are headings; a lesson card reads with its stars ("स्वर १, 3 of 3 stars").
- A letter on its fixed-size tile no longer grows with the phone's text-size setting (it could overflow the tile).
- **White and pale colour swatches get a firmer outline** (the white swatch was 1.06:1 against the screen). This is the one small visual change.

**Contrast fixes, made after the owner's final decision** (same orange and teal hues, only darker; `__tests__/ui/contrast.test.ts` now enforces them):

| Item | Before | Now |
|---|---|---|
| White label on the primary (orange) button | `#FF7043`, 2.74 : 1 | `#D23F10`, **4.71 : 1** |
| White label on the secondary (teal) button | `#26A69A`, 3.0 : 1 | `#007F72`, **4.91 : 1** |
| The outline of an explored item, and the progress bar | teal 2.82 : 1 | the new teal, **4.62 : 1** against the screen |
| Gold stars | gold only, 1.69 : 1 | gold with a dark-amber outline `#8A5A00`: 5.58 : 1 against the screen, 3.30 : 1 against the gold. An unearned star is the outline alone |

Stars are two text glyphs layered (★ filled, ☆ outline). **This relies on the phone's font drawing both glyphs at the same size and position; please check the stars on your phone** (completion screen and lesson list).

Audits:

- **Tap targets:** every button, answer and lesson card is at least 56 dp tall (the minimum is 48), asserted in tests.
- **Reduced motion:** the only motion is the button press spring, which uses Reanimated's default and follows the system "reduce motion" setting (verified in its source). Nothing else moves.
- **Text size (changed to 200%):** every text now follows the phone's setting up to 200% (the most Android offers; `MAX_FONT_SCALE`), was 140%.
  Containers grow with it: buttons and cards have minimum, never fixed, heights; a lesson card stacks its pictures above its title from 150%; the lesson footer
  (the button that moves on, and any "could not be saved" message) may scroll if it ever grows past half the screen, so the lesson body is never squeezed out;
  text inputs follow the same cap. Fixed-size graphics keep a controlled size: letters on their tiles, stars and avatar letters. A test fails if any text
  is drawn without AppText. Tested at 200% on a 640 dp phone: lesson list, welcome, flashcard, explore, question and completion screens.
- **Not verified:** TalkBack on a phone (reading order, announcements), and the largest text size on a phone.

### E. Edge cases

| Situation | Behaviour | Test |
|---|---|---|
| No free space during first install | Nothing installed, nothing left over, recovers when space is freed | installer: ENOSPC |
| No free space during an update | The older valid copy keeps working | installer (existing) |
| First install interrupted | Repaired at the next start | installer (existing) |
| Lessons cannot open | Child: calm "could not be opened" with retry. **Parent: Settings now shows the reason in plain words** (free space, damaged file, file not openable, newer app needed, invalid file, unknown), the code for support, and Try again | content store codes; status card in both languages |
| Language changed or content reloading while a lesson is open | A calm message; saved progress is untouched; the lesson resumes at its saved step when the lessons are back | lesson screens |
| A content failure | Never affects profiles, settings or the parent area | existing + status card |
| Progress cannot be saved (user data) | The step stays with a retry (C3) | existing |

No defect was found in these paths; the changes are the parent-visible reason and the new tests.

## 2. Defects fixed in C3 code during C4 (the complete list)

1. Flashcard screen-reader label (see C). 2. Question prompt label. 3. Results announced; right answer selected.
4. Heading roles. 5. Lesson card label with stars. 6. Symbol text no longer scales inside a fixed tile.
7. Light swatch outline. 8. A test hook (`item-visual-image`) on the artwork image. Nothing in the flow, grouping, question types, content or progress logic changed.

## 3. Verification

- Typecheck, lint and format clean. **36 test suites, 421 tests passing** (C3: 31 and 372).
- Production bundle builds; the developer-tools guard passes (both controls checked).
- `content:check` passes (the committed database matches its source).
- Developer APK: built by GitHub Actions from the final commit (see the hand-over message for the run).

## 4. Not verified (be explicit)

- Speed on a phone (all three budgets), and any low-end phone: **never tested; none available**.
- TalkBack and the largest text size on a phone.
- iOS: only the JavaScript bundle; **no native build or device run**.
- Whether the C3 two-word button-label fix holds on the phone (still awaiting your confirmation).
- Everything about Marathi wording, romanised ids, lesson titles, colour hex values and the new parent-status strings: **unreviewed** (`docs/review-needed.md`).

## 4b. Device results so far (owner, OnePlus CPH2573, Android 16, 360x792 dp)

One run of the Speed panel, from a screenshot (one cold start, one Learn tap, one lesson tap; the plan asked for three of each):

| Measure | Result | Budget |
|---|---|---|
| App code loaded to first screen (the earlier developer figure) | 40 ms | n/a |
| Code loaded to the child's home screen | **74 ms** | under 1000 ms: within |
| Learn tap to the lessons (includes the first-time loading of the content code) | **65 ms** | under 500 ms: within |
| Lesson tap to its first step | **43 ms** | under 500 ms: within |

All three are far inside their budgets on this phone, so **no speed fix was needed or made**.

One more screenshot, of the **completion screen in Marathi** at the normal text size (owner, same phone, 7:02 pm), shows:
the three earned stars drawn gold with a dark outline, evenly spaced; the darker orange "पुन्हा खेळा" button and the quiet
"धड्यांकडे परत" button, both with their full labels; the teal progress bar; the Marathi message and heading. The screenshot does not
show a build number; the darker orange and the outlined stars match the `d52b6d5` build.

**Not yet reported by the owner (so not verified):** an unearned (outline-only) star; the largest text size on any screen; TalkBack;
the airplane-mode and force-close resume test; the Lessons card in parent Settings; the welcome screen's "सुरू करा" button; the
second and third cold-start runs.

## 5. Your device steps

1. Install the new developer APK. Open the app, then **Developer tools**, then the new **Speed** panel.
2. Close the app completely. Open it, tap **Learn**, then a lesson; then open Developer tools and **Refresh**. Do this three times (closing the app each time) and send the three sets of numbers (home screen, Learn tap, lesson tap).
3. Largest text: set the phone's font size to the largest. Look at the lesson list, a lesson's welcome, a flashcard, a question and the completion screen, and the parent Settings and profile screens. Is anything cut off, overlapping or hard to tap? Can you always reach the button that moves on?
3b. Look at the new colours and stars: the buttons (orange and teal) are darker; the stars have a dark outline and empty stars are outlines. Do they look right and clear?
4. TalkBack: turn it on and go through one lesson. Does each flashcard and question read sensibly?
5. Airplane mode, then force-close and reopen mid-lesson: it should resume.
6. Settings (parent area): look at the new **Lessons** card ("The lessons are ready.").
7. Confirm the buttons "सुरू करा" and "पुन्हा खेळा" show their full text.

## 6. Decisions

Decided by the owner after review: the four contrast fixes (done above), and raising the text-size cap to 200% (done above).
**Closed: the owner accepted Milestone 3 on 2026-12-03** (see `docs/MILESTONE_3_CLOSEOUT.md` section 7 for exactly what was and was not separately reported).
