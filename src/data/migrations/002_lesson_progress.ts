import type { Migration } from '../migrate';

/** Tables added by this step that hold a child's data (see CHILD_OWNED_TABLES in index.ts). */
export const LESSON_PROGRESS_TABLES = ['lesson_progress', 'lesson_step_results'] as const;

/**
 * Lesson progress, per child.
 *
 * Lessons, items and steps are referred to by their stable text ids and step keys only. There is
 * no link to the content database: that is a different file, and a lesson may later disappear from
 * the content while its progress stays here.
 *
 * lesson_progress: one row per child and lesson.
 *   status            describes the CURRENT attempt: 'in_progress' or 'completed'. A replay sets it back
 *                     to 'in_progress'; it never makes the lesson "not completed" in history, because
 *                     completed_at and best_stars are kept.
 *   current_step_key  the step to resume at (the start of that step).
 *   best_stars        the best result over all attempts. Only ever goes up.
 *   attempts          how many attempts have been started. +1 only when a new attempt starts (the first
 *                     start, or a replay of a completed lesson). Resuming does not change it.
 *   content_hash      the hash of the lesson's definition when the attempt started. If the lesson has
 *                     changed since, the attempt restarts instead of resuming into different content.
 *   completed_at      the latest successful completion. Kept when a replay starts.
 *
 * lesson_step_results: the scored steps finished so far in the LATEST attempt only (there is no
 * attempt id). Starting a replay or a restart clears them; best_stars is not touched.
 */
export const lessonProgress: Migration = {
  version: 2,
  name: 'lesson progress: lesson_progress, lesson_step_results',
  sql: `
    CREATE TABLE lesson_progress (
      child_id TEXT NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL CHECK (length(lesson_id) > 0),
      status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed')),
      current_step_key TEXT NOT NULL CHECK (length(current_step_key) > 0),
      best_stars INTEGER NOT NULL DEFAULT 0 CHECK (best_stars BETWEEN 0 AND 3),
      attempts INTEGER NOT NULL CHECK (attempts >= 1),
      content_hash TEXT NOT NULL,
      completed_at TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (child_id, lesson_id),
      CHECK (status = 'in_progress' OR completed_at IS NOT NULL)
    );

    CREATE TABLE lesson_step_results (
      child_id TEXT NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL,
      step_key TEXT NOT NULL CHECK (length(step_key) > 0),
      correct_first_try INTEGER NOT NULL CHECK (correct_first_try >= 0),
      total INTEGER NOT NULL CHECK (total >= 0),
      missed_item_ids TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (child_id, lesson_id, step_key),
      CHECK (correct_first_try <= total),
      FOREIGN KEY (child_id, lesson_id) REFERENCES lesson_progress (child_id, lesson_id) ON DELETE CASCADE
    );
  `,
};
