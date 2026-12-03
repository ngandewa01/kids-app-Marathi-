# Checkpoint C4 plan: technical hardening and Milestone 3 close-out

Status: **revised after owner review, awaiting approval. No code has been written.**

Scope retained from the reviewed plan, with these owner corrections applied:

1. **The visual redesign is entirely outside C4.** C4 is technical hardening and the Milestone 3 close-out only.
   The design direction is recorded in `docs/VISUAL_DIRECTION.md` (documentation only).
2. **Legacy code removal is its own commit**, with dependency checks and tests (item D).
3. **Performance budgets are agreed:** first screen under 1 s, lesson list under 500 ms, lesson open under 500 ms.

## Constraints that hold throughout

- C3 behaviour stays stable. Any change to C3 code is a defect fix, listed in the close-out report with its reason
  and a test. The lesson flow, groupings, question types and content structure do not change.
- No unapproved artwork. No illustration is marked approved. Unavailable object lessons stay hidden.
  The registry is tested with a fake asset that exists only in tests.
- Not in C4: audio, characters, animation, games, tracing, rewards, Home redesign, the lesson-screen restyle.
- Milestone 1 and 2 behaviour and tests are preserved; released migrations are untouched.
- No ads, accounts, analytics or network features are added.

## A. Performance measurement against the agreed budgets

| Measure | Budget |
|---|---|
| App code loaded → first screen (cold start) | under 1 s |
| Learn tap → lesson list shown | under 500 ms |
| Lesson tap → first step shown | under 500 ms |

- Add dev-only timing to the developer-tools build, excluded from normal builds by the existing marker guard
  (a new marker is added to `scripts/assert-no-dev-tools.mjs` and verified both ways).
- You run three cold starts, three Learn taps and three lesson opens and send the numbers.
- Anything over budget is fixed in its own commit, with the before and after number. If nothing is over budget, no
  performance change is made.
- Production bundle size is recorded before and after C4 (C3 baseline 4,562,197 bytes).
- **Limit stated up front:** only your phone is available; a low-end Android phone has never been tested. The report
  will say so.

## B. Artwork registry

- One module maps an approved asset id to its bundled image file (literal `require`, as Metro needs). Empty today.
- `ItemVisual` already accepts an image; the lesson screens look it up through the registry.
- The content build fails (and so does CI) when an `approved` asset has no registry entry, or a registry entry names
  an asset that is not `approved`.
- Tests with a fake approved asset: the lesson becomes available, the image is shown, and removing the registry entry
  makes the build check fail.
- Documentation of how approved artwork is added (file, content status, registry line).

## C. Accessibility

- Screen-reader labels, roles and order on the lesson list, player, questions and completion. Visuals are labelled by
  what they are (the letter, the colour), not "image".
- Text at the largest system font size (tested where possible; checked on your phone).
- Contrast checked by a test, including the white colour swatch against its background.
- Tap targets at least 48 dp.
- Reduced motion: audit and record (C3 has almost no motion).
- Visual changes that would be needed are listed as proposals for M5, not made in C4. Label, role and order fixes are made.

## D. Legacy code removal (separate commit)

Findings from inspecting the project now:

- Legacy files: `src/content/marathi.json`, `src/content/load.ts`, `src/content/schema.ts`; `BADGE_ICON` (emoji) in
  `src/domain/progress.ts`; legacy tests `__tests__/content/{schema,devanagari}.test.ts` and parts of
  `__tests__/domain/domain.test.ts`.
- **Not removable without care:** `src/domain/quiz.ts` and `src/domain/speech.ts` import types from
  `src/content/schema.ts`, and `quiz.ts` helpers (`shuffled`, `starsFor`) are used by the new lesson engine and
  activities. `src/content/packs.ts` and `devanagari.ts` are in use. The architecture test also mentions `schema`.

Procedure:

1. Before deleting anything, produce a written dependency check: every import of each legacy file, from `src/`,
   `__tests__/`, `scripts/` and configuration, using a search and the TypeScript compiler.
2. If `quiz.ts` and `speech.ts` still need the old `Item` and `Category` types, either keep those two types in a small
   module of their own or point them at the new curriculum types, whichever changes less. Their behaviour does not change.
3. Delete only what has no remaining reader. `BADGE_ICON` is removed only if nothing displays it; a reward model
   that M6 needs is not designed here.
4. Tests: the legacy tests that exercised only deleted code are deleted with it; the Devanagari check and quiz tests
   whose subject remains are kept or repointed, so no real behaviour loses coverage. The emoji-free test remains.
5. Lint, typecheck, the full test suite, and a production bundle build must pass **at that commit alone**.
6. **One commit, only these changes**, so it can be reverted on its own. If anything unexpected depends on a legacy
   file, I stop and report instead of rewriting M1/M2 code.

## E. Edge cases (each with a test and a calm child message)

- Not enough storage during content install.
- The content database cannot be installed (child sees a calm message; parent a clearer one).
- First install interrupted, repaired at next start.
- Language changed while a lesson is open: progress is kept, the new language's lessons appear.
- A content failure never affects profiles, settings or the parent area.

## F. iOS

No Mac or Apple account is known to be available, so iOS stays an **open gap** in the report. If one appears, add a
build check.

## G. Documentation and close-out

- `docs/MILESTONE_3_C4_REPORT.md` and a Milestone 3 close-out: implemented, tested, device-tested, not verified;
  the native-speaker and educator review checklist; every C3 fix made during C4; open gaps (iOS, unreviewed Marathi
  wording, romanised ids and lesson titles, low-end phone).
- Update `docs/HANDOFF.md` for the new session you plan to open afterwards.

## Verification

Typecheck, lint, format, full tests, mutation checks on the new logic (registry check, edge cases), production bundle
build and the developer-tools guard, a new developer-tools APK for your device checks.

## Your device steps afterwards

1. Three cold starts, three Learn taps, three lesson opens: send the numbers.
2. Largest text size on the lesson list, a question and the completion screen.
3. TalkBack through one lesson.
4. Airplane mode; force-close and reopen mid-lesson.
5. Confirm the C3 button-label fix (full "सुरू करा" and "पुन्हा खेळा").

## Questions that remain

1. The Gajju and Mithu brief for the visual document is now in `docs/VISUAL_DIRECTION.md` with the roles you gave; I
   have not invented appearance details.
2. Should the first (superseded) mockup image be kept anywhere in the repo? I recommend not. Should the latest mockup
   be committed under `docs/` as a labelled concept reference? I recommend yes, only with your say-so.

**I will not write code until you approve this plan.**
