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
