# Data: user.db

All saved data lives in one SQLite file on the phone, `user.db`, opened with `expo-sqlite`. All SQL
is hand-written (no ORM). Nothing is sent anywhere: there is no cloud sync, sign-in, analytics, ads
or purchases.

Learning content is **not** in `user.db`. It is in a separate read-only database per language pack,
`content.<language>.db`, generated from `content-src/` and bundled in the app (see `content-db.md`
and `content-authoring.md`). The two databases never share a table, a connection or an import.
Progress will refer to content by stable text ids only.

## What is stored, and what is not

A child profile holds a **nickname or first name**, an **age** and an **avatar choice**. No
surname, birth date, photo, contact detail, location or device identifier is stored. The family
record holds the chosen interface language and which child is currently selected.

## Schema (migration 1)

```sql
family            -- exactly one row (id = 1)
  id INTEGER PRIMARY KEY CHECK (id = 1)
  language TEXT NOT NULL DEFAULT 'mr-IN'        -- a language tag; validated by the app, not by SQL,
                                                -- so more languages can be added without a migration
  active_child_id TEXT REFERENCES child_profiles(id) ON DELETE SET NULL
  created_at, updated_at TEXT

child_profiles
  id TEXT PRIMARY KEY
  family_id INTEGER NOT NULL DEFAULT 1 REFERENCES family(id) ON DELETE CASCADE
  nickname TEXT NOT NULL COLLATE NOCASE, UNIQUE (family_id, nickname)
  age_months INTEGER NOT NULL CHECK (age_months BETWEEN 12 AND 143)
  age_recorded_at TEXT NOT NULL                 -- the date that age was entered
  avatar_id TEXT NOT NULL                       -- an id such as 'teal'; artwork can replace colours later
  sort_order INTEGER NOT NULL
  created_at, updated_at TEXT

child_settings                                  -- per-child preferences; nothing writes to it yet
  child_id TEXT NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE
  key, value, updated_at TEXT, PRIMARY KEY (child_id, key)

schema_migrations (version, name, applied_at)   -- which steps have been applied
```

**Age is flexible.** It is stored in months as of the date entered, so the app can compute the
current age and finer age bands can be introduced later (`src/domain/profile.ts` defines the bands
as data) without changing any stored value. The parent picks whole years, 2 to 8; the database
accepts 1 to 11 years.

**Several children, one family.** One `family` row; any number of `child_profiles` (the app
limits it to 6). Each child's data is independent.

## Lesson progress (migration 2)

```sql
lesson_progress                                   -- one row per child and lesson
  child_id TEXT NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE
  lesson_id TEXT NOT NULL                         -- a stable text id from the content database; no link to it
  status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed'))   -- the CURRENT attempt
  current_step_key TEXT NOT NULL                  -- the step to resume at (a step key, never a position)
  best_stars INTEGER NOT NULL DEFAULT 0 CHECK (best_stars BETWEEN 0 AND 3)
  attempts INTEGER NOT NULL CHECK (attempts >= 1)
  content_hash TEXT NOT NULL                      -- the lesson's definition when this attempt began
  completed_at TEXT                               -- the latest successful completion
  updated_at TEXT NOT NULL
  PRIMARY KEY (child_id, lesson_id)

lesson_step_results                               -- the scored steps of the LATEST attempt only
  child_id, lesson_id, step_key, correct_first_try, total, missed_item_ids (JSON), updated_at
  PRIMARY KEY (child_id, lesson_id, step_key)
  FOREIGN KEY (child_id, lesson_id) REFERENCES lesson_progress ON DELETE CASCADE
```

Both tables are in `CHILD_OWNED_TABLES` (each migration file exports its own tables, and
`migrations/index.ts` combines them), so deleting a profile removes them, with the cascade as a second net.
Migration 1 is unchanged. Migration 2 only adds tables: an existing database keeps its profiles, settings and language.

### The rules (all in one transaction each, so a failed write changes nothing)

| Situation | What happens | `attempts` | `best_stars` | `completed_at` | step results |
|---|---|---|---|---|---|
| First time a child opens a lesson | New row at the first step | 1 | 0 | none | none |
| Interrupted attempt, same content, saved step still exists | **Resume** where it was; nothing is written | unchanged | unchanged | unchanged | kept |
| Completed lesson opened again | **Replay**: back to the first step, status `in_progress` | **+ 1** | **kept** | **kept** | **cleared** |
| Interrupted attempt, but the lesson's content hash changed | **Restart** from step 1 | unchanged | kept | kept | cleared |
| Interrupted attempt, but the saved step no longer exists | **Restart** from step 1 | unchanged | kept | kept | cleared |
| Lesson completed | status `completed` | unchanged | **only goes up** (`max`) | **set to now** (latest completion) | kept (latest attempt) |
| Completed again (double tap) | nothing changes | unchanged | unchanged | unchanged | unchanged |
| Lesson removed from the content | Progress is **kept** and ignored; never deleted | | | | |

- **A new attempt is counted only when one genuinely starts:** the first start, or a replay. Resuming
  never counts. A restart because the content changed is *not* counted either: it is the same attempt
  starting over because the content moved under it, not one the child chose to begin.
- **Step results are for the latest attempt only.** There is no attempt id, so there is one set of
  results per lesson. Starting a replay or a restart clears them; `best_stars`, `completed_at` and
  `attempts` are never cleared. After a completion they stay until the next replay starts.
  Only scored (practice) steps have results, and `resume` rebuilds the score and the missed items from them.
- **`status` describes the current attempt.** A replay in progress is `in_progress` even though the lesson
  was completed before; that history is in `completed_at` and `best_stars`.
- **`completed_at` is the latest successful completion.** Starting a replay does not clear it, and
  abandoning a replay leaves the earlier completion in place.
- Saving needs the same `content_hash` as the attempt began with (`stale-content` otherwise), a lesson that
  was started, and an unfinished attempt.

The rules are written as pure functions in `src/domain/lessonAttempt.ts` and applied by
`src/data/repositories/lessonProgress.ts`. `src/data/lessonRunner.ts` is the one place that says when to
save (see `lessons.md`). The user-data code imports nothing from `src/data/content/`.

## Migrations

`src/data/migrate.ts` applies numbered steps from `src/data/migrations/`.

- Steps are numbered 1, 2, 3… with no gaps, and are never edited once released: add a new one.
- Each step runs in its own transaction with its record in `schema_migrations`. A failure undoes
  that step completely and the database stays at the last good step.
- Running again does nothing. A database from a **newer** app version is refused rather than
  guessed at.
- Foreign keys are switched on at open (SQLite has them off by default) and the app checks that
  the setting took effect.

To change the schema: add `00N_name.ts` to `src/data/migrations/`, append it to `USER_MIGRATIONS`,
and add a test that upgrades a database from the previous version.

## Deleting a profile

`deleteProfile` runs in one transaction: it deletes the child's rows from every table listed in
`CHILD_OWNED_TABLES`, clears the family's active child if it was that child, and deletes the
profile. If any step fails, nothing is deleted. The `ON DELETE CASCADE` rules are a second safety
net. **Rule for later milestones:** any new table holding a child's data must have a `child_id`
column that references `child_profiles` with `ON DELETE CASCADE` and must be added to
`CHILD_OWNED_TABLES`. A test fails if a table has a `child_id` column and is not listed.

## Tests

Tests run the same SQL on Node's built-in SQLite (`node:sqlite`, Node 22), through the same
`Database` interface the app uses with `expo-sqlite`. This proves the SQL, migrations and
transactions. It does **not** prove behaviour of the `expo-sqlite` native module on a phone.
