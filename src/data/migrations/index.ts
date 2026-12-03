import type { Migration } from '../migrate';
import { CHILD_OWNED_TABLES as INITIAL_CHILD_TABLES, initial } from './001_initial';
import { LESSON_PROGRESS_TABLES, lessonProgress } from './002_lesson_progress';

/**
 * Every table that holds a child's data: each migration contributes its own. Every one has a
 * `child_id` that cascades from child_profiles, and deleting a profile removes the rows of each.
 * A test fails if a table has a child_id column and is not listed here.
 */
export const CHILD_OWNED_TABLES = [...INITIAL_CHILD_TABLES, ...LESSON_PROGRESS_TABLES] as const;

/** Every step in the user database's history, oldest first. Never edit a released step: add a new one. */
export const USER_MIGRATIONS: readonly Migration[] = [initial, lessonProgress];
