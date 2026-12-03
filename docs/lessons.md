# The lesson engine

Pure TypeScript in `src/domain/`: no React, no database, no audio. Screens (a later checkpoint)
render its state and send it events. Everything it needs comes from the curriculum.

## The eight-step flow

Defined in `content-src/shared/flows.json`, not in code. Step keys, in order:

| # | Key | What | Left out when |
|---|---|---|---|
| 1 | `welcome` | lesson introduction (title, goal if one was written) | never |
| 2 | `introduction` | flashcards showing each visual | never |
| 3 | `look_listen` | flashcards showing the visual with its name (silent for now) | never |
| 4 | `explore` | tap every item | lesson has fewer than 4 items |
| 5 | `guided_practice` | multiple choice, visual to name, 3 answers | never |
| 6 | `independent_practice` | multiple choice, mixed directions | lesson has fewer than 5 items |
| 7 | `review` | multiple choice on the items missed | no mistakes were made |
| 8 | `completion` | stars and summary | never |

Both skip rules are data (`minItems`, `runIf`). Short lessons therefore skip steps with no code.

## Pieces

- `lessonFlow.ts`: `resolveFlow` (static skips), `conditionHolds` and `nextRunnableIndex` (dynamic skips).
- `activities/`: the playable activities, each `state + events + create + reduce + isDone`:
  `flashcard`, `explore`, `multiple_choice`. All work in silence. `index.ts` is the registry; its
  header says how to add one. (Listen-and-pick needs audio, so it does not exist yet, and the
  schema rejects it.)
- `lessonRun.ts`: `createLessonEngine({ lessonId, items, pool, flow, random })` gives
  `start()`, `resume(point)`, `dispatch(run, event)`, `canContinue(run)`, `resumePoint(run)`.
- `lessonAvailability.ts`: whether a lesson can be opened (see below).

A run is plain data (`stepKey`, `status`, `activity`, `missedItemIds`, `scored`, `stars`) that
survives being saved as text. The screens send `next`, `tap`, `answer` to the activity and
`continue` when `canContinue(run)` is true. A step never moves on by itself.

## Rules worth knowing

- **Steps are identified by key**, never by position. `resume` takes a `ResumePoint` (a step key plus
  the mistakes and score so far). A step key that no longer exists starts the lesson again; a saved
  step that is skipped for this lesson moves on to the next one that runs.
- **A wrong tap removes that answer** and the child keeps trying. Nothing is a failure.
- **Stars come from first-try answers in the practice steps only.** The review is not scored.
  Reaching the end always earns at least one star (reusing `starsFor`: 90% three, 60% two).
- Wrong answers are taken from the lesson's whole category, not only the lesson.
- Randomness is injected, so tests are repeatable.

## Availability

Letters and numerals use a symbol tile and colours a swatch, so those lessons are always available.
An object lesson is **unavailable until artwork for every item is approved**; reading the word is
not accepted as a substitute for recognising a picture. Approving artwork is a content change.
Unavailable lessons stay in the content (so the artwork brief and the lesson are ready), and the
screens will hide or mark them using `lessonAvailabilities(curriculum)`.

## Saving progress (checkpoint C2)

`src/data/lessonRunner.ts` joins the engine to `user.db` (rules and table layout: `data.md`):

- `startLesson(db, session, engine)`: before the first step. Begins a new attempt, resumes an
  interrupted one (`engine.resume(point)` with the point rebuilt from saved step results), or starts a replay.
- `continueLesson(db, session, engine, run)`: when the child moves on. It takes the step's result
  (`engine.stepResult(run)`), sends `continue`, and saves the next step together with that result, or
  records the completion with its stars. **If saving fails it throws and returns nothing**, so the screen
  must keep showing the step that is actually saved; trying again works.
- A **session** is `{ childId, lessonId, contentHash }`. Progress is saved for the child who *started*
  the lesson, even if the active child is switched meanwhile. The hash comes from the content database
  (`lessonHashes`).

The data store exposes the same two actions and the active child's `progress` by lesson id.

## The lesson screens (checkpoint C3)

Child shell: **Learn** (शिका) opens `/lessons`. Routes are in `src/app/(child)/lessons/`; the screens are in
`src/features/lessons/`.

- **List** (`LessonListScreen`): lessons by topic, **only the available ones**. A lesson whose artwork is not
  ready is hidden completely: never shown locked, greyed or marked. Every listed lesson is open, in any order.
  Each card shows a few of its items and the active child's best stars. It asks who is playing if no child is
  chosen, and says so calmly while loading, when the language has no lessons, or when content failed.
- **Player** (`LessonPlayerScreen`, logic in `useLessonPlayer`): what is shown is chosen by the step's **type**
  in the lesson flow (data), never by the lesson: welcome, flashcards, explore grid, questions (practice and
  review), completion. Everything is silent. A wrong answer only fades; "right" shows the encouraging message and a Next button.
- **Saving**: every step boundary goes through `useData.continueLesson` (see Saving progress above). **The screen
  never moves on if the save fails**: the step the child just finished stays, with "Your progress could not be
  saved" and a retry. Double taps are ignored while saving.
- **Resume and replay**: opening a lesson that is in progress resumes it automatically. Opening a **completed**
  lesson shows its best stars first; the replay (a new attempt, see `data.md`) starts only when the child taps
  "Play again", so just looking at a finished lesson never counts as an attempt.
- **Completion** shows stars and an encouraging message only. No score, no attempts, no rewards.
- **The child is fixed when the lesson starts**; progress is saved for that child even if the active child is
  changed afterwards.
- **Visuals** (`src/ui/components/ItemVisual.tsx`): a symbol tile, a colour swatch, an illustration, or a
  designed placeholder tile (no text, no emoji). `ItemVisual` accepts the approved artwork as a prop, so
  artwork can replace placeholders with no change to lesson logic. Approved artwork is found by asset id in the
  **artwork registry** (`src/ui/artwork/registry.ts`, empty until artwork is approved; how to add to it:
  `content-authoring.md`). An asset approved in the content but missing from the registry shows the placeholder, and the
  content build refuses that state.

## Not in this milestone

Audio, characters and animation, games, rewards, tracing, the Home redesign.
