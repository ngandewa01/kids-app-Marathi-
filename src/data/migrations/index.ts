import type { Migration } from '../migrate';
import { initial } from './001_initial';

export { CHILD_OWNED_TABLES } from './001_initial';

/** Every step in the user database's history, oldest first. Never edit a released step: add a new one. */
export const USER_MIGRATIONS: readonly Migration[] = [initial];
