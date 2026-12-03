import type { Migration } from '../migrate';

/**
 * Tables that hold a child's data. Every one has a `child_id` column that points at
 * `child_profiles` and is removed with the child. A test checks that this list and the schema
 * agree, so a table added later cannot be forgotten when a profile is deleted.
 */
export const CHILD_OWNED_TABLES = ['child_settings'] as const;

export const initial: Migration = {
  version: 1,
  name: 'initial: family, child profiles, child settings',
  sql: `
    -- One row only: the family on this device. It holds settings that apply to everyone.
    CREATE TABLE family (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      language TEXT NOT NULL DEFAULT 'mr-IN',
      active_child_id TEXT REFERENCES child_profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    -- A child using the app. Only a nickname, an age and an avatar choice are kept.
    -- Age is in months as of age_recorded_at, so it can be brought up to date and re-banded later.
    CREATE TABLE child_profiles (
      id TEXT PRIMARY KEY,
      family_id INTEGER NOT NULL DEFAULT 1 REFERENCES family(id) ON DELETE CASCADE,
      nickname TEXT NOT NULL COLLATE NOCASE CHECK (length(trim(nickname)) > 0),
      age_months INTEGER NOT NULL CHECK (age_months BETWEEN 12 AND 143),
      age_recorded_at TEXT NOT NULL,
      avatar_id TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (family_id, nickname)
    );
    CREATE INDEX child_profiles_order ON child_profiles (family_id, sort_order);

    -- Per-child preferences. Deleted with the child.
    CREATE TABLE child_settings (
      child_id TEXT NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (child_id, key)
    );

    -- Added last: family and child_profiles refer to each other, so both tables must exist first.
    INSERT INTO family (id) VALUES (1);
  `,
};
