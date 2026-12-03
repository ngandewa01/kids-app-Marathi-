# Milestone 3, checkpoint C1: content and lesson domain

Scope (approved): the Marathi content source, validated schemas, the content database builder, the
content database access layer (using the C0 installer), the pure lesson engine and activity logic,
tests, CI drift check and documentation. **No screens, navigation, progress saving, audio, games,
rewards or tracing.** Content is not connected to app start-up.

## 1. Status in four parts

**Implemented**
- `content-src/` for Marathi: 9 categories, 111 items, 25 lessons, 43 artwork requests; the eight-step
  flow as shared data.
- Zod schemas and cross-checks shared by the builder, the phone and the engine's types.
- Builder: `npm run content:build` writes `assets/content/content.mr-IN.db` (106 KB), deterministically.
  `npm run content:check` is the CI drift check.
- Access layer in `src/data/content/`: the C0 installer (moved from the developer folder), read-only
  opening, a repository that rebuilds and re-validates the curriculum, and a separate content store.
- Pure engine in `src/domain/`: flow resolution, run state machine keyed by step key, `flashcard`,
  `explore` and `multiple_choice` activities, and lesson availability.
- Lint rules and tests that keep content code and user-data code from importing each other.
- Docs: `content-authoring.md`, `content-db.md`, `lessons.md`; `data.md` and `architecture.md` updated.
- A developer-only on-phone check for the real access layer and engine.

**Tested (automated, in the sandbox)**
- `npm run check`: typecheck, lint (no warnings), formatting and **21 suites / 266 tests, all passing**
  (the C0 baseline was 13 suites / 151 tests; no existing test was removed or weakened. The 18 C0
  installer tests moved with the installer and still pass, including all seven device scenarios'
  logic with the string `contentVersion`).
- Eight new suites (115 new tests): schema, real content source, builder and drift check, access
  layer and store, flow resolution, activities, run engine, availability.
- Determinism: building twice gives byte-identical files. Drift detection: a stale database, a missing
  one, an orphan one and a damaged one are each reported (the CLI was also run against a deliberately
  edited source and exits 1 with a readable diff).
- The new tests were checked by breaking the code on purpose, ten different ways (for example: review
  always runs, an off-by-one in the skip rule, mistakes not remembered, review being scored, missing
  artwork counted as ready, the installer always recopying, orphan items allowed, a random value in the
  file). Every one was caught. One of my own tests could hang when its target step vanished; it now fails fast.
- Normal Android and iOS bundles build, contain no developer tools or fixtures (`check:bundle`), and do
  **not** contain the content database. With developer tools on, both platforms bundle
  `content.mr-IN.db` and the guard fires.

**Device-tested**
- C0 installer scenarios: passed on one Android phone, including restart (C0).
- **C1 production layer, first run (Android, owner's screenshot): every line passed.** First install
  reported `installed` (content `844f41506a5a`); 9 categories, 111 items, 25 lessons; 14 of 25 lessons
  available; review flags unreviewed / unreviewed / proposed; the nine colours with their hex values;
  **load time 89 ms for the first start (install + read + check) and 33 ms for the second**; "second
  start" reported `current`; English reported `unavailable`; the 5-item lesson ran all seven steps
  with 3 stars, ran review after a wrong tap on every question (1 star), and the 3-item lesson skipped
  explore and mixed practice; a write to the production content database was refused; `user.db`
  unchanged (1 child, 0 settings). Phone model and Android version were not recorded.
- **Later run (owner's second screenshot, about 22 minutes after the first): every line passed again,
  and the first line reported install `current`** (same content `844f41506a5a`, so the installed file
  was kept and not recopied). Load time 65 ms first, 58 ms second. The screenshot does not show whether
  the app had been force-closed before this run; that is still to be confirmed.
- **Still to do (confirm):** press "Run C1 checks" a second time (the first line should then say `current`
  instead of `installed`), then force-close, reopen and run it again.

**Not verified**
- Restart behaviour of the production layer (the second press and the force-close run above). Runtime code deliberately avoids
  newer regular expressions (Unicode property escapes), which stay in build-time scripts, because that
  risk cannot be ruled out without a device.
- iOS has not been run natively. No low-end phone.
- Nothing in a normal build exercises content yet (by design); the screens come in C3.
- Interface wording, romanised ids, lesson titles and swatch colours have not been reviewed by a person.

## 2. Colour swatches for your review (`swatchColours: proposed`)

| Id | Name | Hex |
|---|---|---|
| `colors.red` | लाल | `#D32F2F` |
| `colors.blue` | निळा | `#1976D2` |
| `colors.green` | हिरवा | `#388E3C` |
| `colors.yellow` | पिवळा | `#FBC02D` |
| `colors.orange` | नारिंगी | `#F57C00` |
| `colors.purple` | जांभळा | `#7B1FA2` |
| `colors.brown` | तपकिरी | `#6D4C41` |
| `colors.black` | काळा | `#000000` |
| `colors.white` | पांढरा | `#FFFFFF` |

They are my proposal, not approved palette values. Note for C3: white needs a visible border on a
light background. Changing a value is a one-line edit in `content-src/mr-IN/items.json` plus a rebuild.

## 3. Marked unreviewed

- **Romanised ids** (`swar.aa`, `vyanjan.tta`, `vyanjan.dnya` ...): written by me. Retroflex letters are
  `tta ttha dda ddha nna` and dental ones `ta tha da dha na`. Recorded as `romanisedIds: unreviewed`.
- **Lesson titles**: category title plus a Devanagari numeral (`स्वर १`). `lessonTitles: unreviewed`.
- **Learning goals** are not written: `goalText` is optional and empty. I did not invent teaching copy.
- A test fails if these flags are changed without someone meaning to.

## 4. Architecture decisions

1. **Installer promoted, not copied.** `installer.ts` and `expoFiles.ts` moved to `src/data/content/`
   (production code may not import developer code). The spike wraps the real adapter for its
   damage-simulating hook, and uses its own file, `content.spike.db`; a test keeps that name apart
   from every `content.<language>.db`.
2. **`contentVersion` is a string** (a SHA-256 of the whole source), plus a SHA-256 per lesson
   (`lessons.content_hash`) for C2's resume rule. No number to forget to bump.
3. **Steps and items are keyed by stable id / step key.** `flow_template_steps` has the primary key
   `(template_id, step_key)`; `position` only orders. Item ids are semantic (`swar.a`), not `swar-1`.
4. **One schema for everything.** The same Zod schemas validate the authored source, the loaded
   database rows and the engine's types. The loader re-runs the full checks, so a damaged or edited
   database is refused rather than half-trusted.
5. **Visuals are a closed union**: `symbol`, `swatch`, `illustration`. There is no emoji visual and no
   read-and-pick fallback. An object lesson is unavailable until all its artwork is `approved`;
   approving art is a content edit (tested end to end).
6. **Flow is data**: skip rules are `minItems` and `runIf` (a closed list the engine evaluates).
   Tests run the engine on a shortened and a reordered template with no code change.
7. **Engine is pure and serialisable.** A run and a `ResumePoint` (step key, mistakes, score) survive
   `JSON.stringify`. C2 will persist the resume point; C1 only defines its shape.
8. **`quiz.ts` untouched**; the multiple-choice module reuses its `shuffled` and `starsFor` and
   duplicates about 40 lines of answer-elimination logic (a trade-off agreed in review).
9. **Content store is separate** from the user-data store and is **not wired into start-up**. A content
   failure cannot affect profiles or settings.
10. **Lint rules** forbid `src/data/content/**` and the user-data code from importing each other.
11. **Deterministic build; drift check on a logical dump** (schema plus every row in order), because the
    SQLite file header changes between Node releases. Byte-identity is tested within one environment.

## 5. Deviations and additions to flag

- **`explore` is a third activity module** (the approved plan listed flashcard and multiple choice plus
  presentation steps). Step 4 needs a playable, silent tap-to-explore behaviour with a completion rule;
  it is about 20 lines.
- **Audio references are not authored.** The database layout allows audio roles in `assets` and
  `item_assets` (so M4 needs no migration of structure), but the source schema, builder and code have
  nothing audio in them: they would be unused. Say if you want authored audio references in C1.
- `regions` from the legacy content file was dropped from the pack info (nothing uses it).
- The bundle guard lists `content.mr-IN.db` as a developer-only marker. **That is correct for C1 only**
  and must be removed in C3 when start-up wiring puts the database in normal builds (a comment says so).
- `expo-file-system` was added in C0 with npm because `expo install` is blocked here; `tsx` is the new
  dev dependency approved for the builder.

## 6. Run the C1 device check

Build the APK with developer tools (Actions, "Android APK", tick *Include the developer-only
compatibility screen*), install, open Developer tools, find **"Content database, production layer
(Milestone 3 · C1)"**, press **Run C1 checks**. Expected: every line ✓; 9 / 111 / 25; 14 of 25 lessons
available; install `installed` the first time; a "load time" line; a "second start" line saying
`current`; English `unavailable`; the three lesson step sequences; "write refused: true"; "user.db
unchanged: true". Press it twice (the first line should then say `current`), then force-close, reopen
and run it again. Send the ✗ lines or a screenshot, and the load times.

## 7. Proposed C2: progress persistence (needs separate approval)

Goal: save lesson progress per child in `user.db`, independent for each child, using the C1 engine's
`ResumePoint`. No screens (C3).

1. **Migration 002** (additive; `001` untouched):
   `lesson_progress(child_id, lesson_id, status, current_step_key, best_stars, attempts, content_hash,
   completed_at, updated_at)` keyed `(child_id, lesson_id)`, and
   `lesson_step_results(child_id, lesson_id, step_key, correct_first_try, total, missed_item_ids,
   updated_at)` keyed `(child_id, lesson_id, step_key)`. Both reference `child_profiles` with
   `ON DELETE CASCADE` and join `CHILD_OWNED_TABLES` (each migration file exports its own tables; the
   existing test then covers them). Content is referred to by stable text ids only; no link to the content database.
2. **Repository** in `src/data/repositories/`: save a step checkpoint, complete a lesson (best stars never
   lowered, attempts counted), load a child's progress and a `ResumePoint`. Every function takes a
   `childId`; writes are transactional.
3. **Drift rule**: a saved lesson whose `content_hash` differs from the content database's current hash
   resumes from step 1 and keeps `best_stars`; a saved step key that no longer exists does the same;
   lessons removed from content keep their rows and are ignored, never deleted.
4. **Store**: progress for the active child, loaded with the existing reload; a lesson run is pinned to
   the child who started it, so switching the active child mid-lesson cannot write to the wrong child.
5. **Tests**: upgrade a version-1 database holding real profiles; two children, same lesson,
   independent; deleting a child removes only their progress; recreating the same nickname starts empty;
   checkpoint and resume; stars never decrease; hash drift and removed step keys; transaction rollback;
   the `CHILD_OWNED_TABLES` consistency test.
6. **Device check** (developer screen only): create two children, write progress for each, force-close,
   verify both survive and stay separate, delete one.
7. Content and user data stay in separate files: the repository takes plain ids and hashes, and imports
   nothing from `src/data/content/`.

**Decisions for you in C2:** (a) is replaying a completed lesson allowed and does it restart at step 1
(proposed: yes, and `attempts` counts it); (b) keep per-lesson best stars only, or also the latest run
(proposed: best only, plus the resume point); (c) how long orphaned progress for removed lessons is kept
(proposed: indefinitely; it is tiny).
