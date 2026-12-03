# Milestone 3, checkpoint C2: lesson progress persistence

Scope (approved): save lesson progress per child in `user.db`, with the attempt, step-result, stars,
completion and drift rules the owner specified. **No screens, navigation, Home, audio, games, rewards or
tracing, and nothing changed in `src/data/content/`.** Content is still not connected to app start-up.

## 1. Status in four parts

**Implemented**
- Migration 2 (`002_lesson_progress.ts`): `lesson_progress` and `lesson_step_results`. Additive; migration 1 is untouched.
- `src/domain/lessonAttempt.ts`: the attempt, resume and drift rules as pure functions.
- `src/data/repositories/lessonProgress.ts`: `beginLesson`, `saveCheckpoint`, `completeLesson`, and reads.
  Every function takes a `childId`; every write is one transaction.
- `src/data/lessonRunner.ts`: `startLesson` and `continueLesson`, the one place that decides when to save.
- `LessonEngine.stepResult(run)` in the engine, so a finished practice step's result can be saved.
- The data store loads the active child's progress with its existing reload, and exposes `startLesson`
  and `continueLesson`; saves go to the child who started the lesson.
- A developer-screen device check, "Lesson progress (Milestone 3 · C2)".
- Docs: `data.md` (tables and a rules table), `lessons.md`, `architecture.md`, `decisions.md`, `HANDOFF.md`.

**Tested (automated, in the sandbox)**
- `npm run check`: typecheck, lint (no warnings), formatting and **25 suites / 329 tests, all passing**
  (C1 closed at 21 / 266). Four new suites, 63 new tests: attempt rules, repository, runner integration, store.
- One existing test was updated: `migrate.test.ts` lists the exact tables of a new database, and migration 2
  adds two. Nothing else existing changed. The C0 and C1 tests all still pass unchanged.
- What the tests cover:
  - **Migration:** a version-1 database holding two profiles, settings and a language is upgraded; all of it
    survives and the new tables are empty. Constraint checks (stars 0 to 3, attempts at least 1, a completed
    lesson needs a date, a result cannot exceed its total, a result needs a progress row).
  - **Attempts:** first start is 1; resuming any number of times stays at 1 and writes nothing; replay is + 1;
    a restart (hash changed, or step removed) keeps the count; repeated replays count each.
  - **Step results:** latest attempt only; cleared by a replay or a restart; kept after a completion.
  - **Stars and dates:** best only goes up (a worse replay never lowers it); `completed_at` is the latest
    completion; starting or abandoning a replay does not clear it; a double completion changes nothing.
  - **Drift and removal:** resume only when hash and step key are both valid; a lesson removed from the
    content keeps its progress.
  - **Children:** two children on one lesson are independent; deleting one removes only theirs (also with
    foreign keys off); a new child with a deleted child's nickname starts empty; a run saves for the child
    who started it even after another child is made active.
  - **Atomicity:** an injected failure in a replay, a restart, a checkpoint, a completion and a first start each
    leave count, results, stars, status and dates exactly as before; retrying after the failure works.
  - **Integration:** the real engine on the real Marathi lessons, saved step by step: interrupt, resume with a new
    engine, and finish with the same stars as an uninterrupted lesson.
- The new tests were checked by breaking the code on purpose, 14 ways (for example: a replay that does not add
  an attempt, a resume or restart that does, a hash change ignored, a removed step ignored, best stars that can
  drop, old step results kept on a replay, a replay that clears the completion date, a completion that is not
  idempotent, a stale hash accepted, step results missing from the child-data list, a miscounted score, a save
  to the wrong child). Every one was caught.
- Normal Android and iOS bundles build and contain no developer tools or fixtures (`check:bundle`) and not the
  content database. With developer tools on, the guard finds the new markers, so it works. `content:check` passes.

**Device-tested** (Android, one phone, owner's screenshots)
- **"2 · Verify after restart" (after a force-close): every line passed.** Asha survived the restart (in
  progress at `independent_practice`, attempts 1, best 0); Ravi survived (completed, attempts 1, best 3, with a
  completion date); Asha's saved step result was 4 of 5 with `swar.a` missed; Ravi had his own two step
  results; Asha resumed (attempts still 1, score 4/5) and finished with 3 stars; Ravi's replay made attempts 2
  with best 3, the completion date kept and the old step results cleared; a worse replay (1 star) left best at 3;
  changed content restarted from step 1 with attempts unchanged (3) and best 3; a simulated failed save was
  refused and changed nothing; deleting Ravi left only Asha's progress and no step results for Ravi; and the
  real `user.db` was unchanged by the check.
- **"3 · Check the real user.db upgrade": passed.** Migrations applied `1, 2`, tables `lesson_progress` and
  `lesson_step_results` exist, real `user.db` unchanged by the check. The real database reports **2 children**;
  earlier checks (C1) showed 1. This check never writes to the real database (the writes above went to the
  scratch file), so the most likely explanation is a profile added since, but that is not confirmed.
- Not shown in the screenshots: the output of button 1 (its effect is visible in button 2's results), the phone
  model and the Android version.
- **An unexplained number to look at:** the device screen's older timer "App code loaded to first screen"
  read **33,338 ms** in the third screenshot (61 ms in Milestone 0). It measures from the app code loading to
  the first screen being drawn, before any data or content work, and C2 adds nothing to that path, so a C2
  cause is unlikely. It may be an artifact (for example the app process started in the background and brought
  forward later). It is not confirmed either way: see the open items.

**Not verified**
- The 33,338 ms start-up reading above (cause unknown; to be re-measured).
- Whether the real database's 2 children are expected (to be confirmed by the owner).
- iOS has not been run natively; no low-end phone; no screen uses progress yet (C3).
- Whether a restart because of changed content should count as an attempt: see section 3.

## 2. Migration details

`002_lesson_progress.ts` creates:

```sql
lesson_progress(child_id REFERENCES child_profiles ON DELETE CASCADE, lesson_id, status, current_step_key,
  best_stars DEFAULT 0 CHECK 0..3, attempts CHECK >= 1, content_hash, completed_at, updated_at,
  PRIMARY KEY (child_id, lesson_id), CHECK (status = 'in_progress' OR completed_at IS NOT NULL))
lesson_step_results(child_id REFERENCES child_profiles ON DELETE CASCADE, lesson_id, step_key,
  correct_first_try, total, missed_item_ids, updated_at, PRIMARY KEY (child_id, lesson_id, step_key),
  CHECK (correct_first_try <= total),
  FOREIGN KEY (child_id, lesson_id) REFERENCES lesson_progress ON DELETE CASCADE)
```

`migrations/index.ts` now combines each migration's child-owned tables into `CHILD_OWNED_TABLES`
(`001_initial.ts` is untouched; its export is imported under another name). The existing guard test
covers both new tables. The migration runs once, in its own transaction, on the next app start.

## 3. Decisions and one question

Behaviour follows your four clarifications exactly (see `data.md`'s rules table). Engineer choices,
all listed in `decisions.md`:

- **One interpretation to confirm:** a restart because the content changed (or the saved step vanished)
  **does not** add to `attempts`. Your wording ("preserving ... historical attempt count") allows either.
  I chose "same attempt starting over". Counting it instead is a one-line change plus its tests.
- `status` describes the current attempt; a replay in progress is `in_progress`, with the history in
  `completed_at` and `best_stars`.
- Completing an already completed lesson is a no-op (a double tap cannot move the date).
- Saving requires the same content hash the attempt started with (`stale-content` otherwise).
- Only scored (practice) steps have saved results; the review step is not scored.
- The device check uses a scratch database so it never adds fake children to your real profile list.

## 4. Run the C2 device check

Build the APK with developer tools (Actions, "Android APK", tick *Include the developer-only
compatibility screen*), install, open Developer tools, find **"Lesson progress (Milestone 3 · C2)"**.

1. Press **3 · Check the real user.db upgrade**. Expect migrations `1, 2`, two lesson tables, and your
   existing children still counted (it was 1 in earlier runs).
2. Press **1 · Write progress for two children**. Expect two lines (Asha in progress at
   `independent_practice`, Ravi completed with 3 stars, each attempts 1).
3. **Force-close the app**, reopen, open Developer tools, press **2 · Verify after restart**. Expect every
   line ✓: both survive and stay separate; Asha resumes with attempts still 1; Ravi's replay makes attempts 2
   with best 3, the completion date kept and the old step results cleared; a worse replay leaves best at 3;
   changed content restarts without adding an attempt; a simulated failed save changes nothing; deleting
   Ravi leaves Asha's progress.
4. Each run ends with "real user.db unchanged by this check: true". Send me any ✗ lines or screenshots.

## 5. Proposed C3: lesson screens (needs separate approval)

Goal: a child can browse available lessons and play one end to end on the phone, with progress saved.
Silent, no audio, no emoji, no development-status labels, no games, rewards, tracing or animation.

1. **Connect content to start-up, safely.** Load the content store after the user data is ready, in the
   background: a content error never blocks profiles, settings or the parent area (lessons just show
   unavailable). Remove the temporary `content.mr-IN.db` marker from the bundle guard; extend the guard to
   assert that normal builds now do contain the database and still no developer tools.
2. **`ItemVisual`** (`src/ui`): a symbol tile, a colour swatch, an illustration, and the designed
   placeholder tile as the fallback, so approved art can replace placeholders with no logic change.
3. **Screens in `src/features/lessons/` and routes in `src/app/(child)/lessons/`:** a lesson list (by
   category, with the child's stars) and a lesson player that renders each step type (welcome, flashcards,
   explore, multiple choice, review, completion). The player uses `useData.startLesson` / `continueLesson`
   with a session pinned to the child who started it, never advances if a save fails (shows a calm retry),
   resumes automatically, and offers "play again" after completion (a replay).
4. **Child shell:** the "Learn" button replaces the foundation note. Nothing else on the shell changes.
5. **Interface wording** in `mr-IN` and `en-IN` typed files, marked unreviewed. Tap targets 56 dp, text
   scaling up to 1.4x, calm error and empty states.
6. **Tests:** component tests with Testing Library (a full lesson played through the UI with a fake
   database, a failed save, no active child, an unavailable lesson, text at large size), architecture
   tests for the new layer, and a device pass: play a lesson, force-close mid-lesson, reopen, resume.
7. **Exclusions:** audio, characters, animation, games, rewards, tracing, Home redesign, parent dashboard.

**Decisions for you in C3:** (a) unavailable object lessons: hide them from the list (my recommendation,
since a "coming soon" label is a development-status label) or show them locked; (b) lesson order: all
lessons open in order, with no locking (recommended); (c) what a child sees at completion: stars and a
positive message only (attempts and best results stay for the parent dashboard, later); (d) the Marathi
interface wording needs a native-speaker review before release.
