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

## Not in this milestone

Saving progress (a `ResumePoint` has a shape but nothing stores it), screens, audio, characters,
games, rewards, tracing.
