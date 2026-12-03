import {
  canAddProfile,
  isAvatarId,
  isValidAgeMonths,
  normalizeNickname,
  sameNickname,
  type AvatarId,
} from '../../domain/profile';
import type { Database } from '../db';
import { CHILD_OWNED_TABLES } from '../migrations';

export type ChildProfile = {
  id: string;
  nickname: string;
  /** Age in months on `ageRecordedAt`. Use the domain's currentAgeMonths for the age now. */
  ageMonths: number;
  ageRecordedAt: string;
  avatarId: AvatarId;
};

export type ProfileInput = { nickname: string; ageMonths: number; avatarId: string };

export type ProfileErrorCode =
  | 'invalid-nickname'
  | 'invalid-age'
  | 'invalid-avatar'
  | 'duplicate-nickname'
  | 'limit-reached'
  | 'not-found';

export class ProfileError extends Error {
  constructor(readonly code: ProfileErrorCode) {
    super(code);
    this.name = 'ProfileError';
  }
}

type Row = {
  id: string;
  nickname: string;
  age_months: number;
  age_recorded_at: string;
  avatar_id: string;
};

const COLUMNS = 'id, nickname, age_months, age_recorded_at, avatar_id';

function fromRow(row: Row): ChildProfile {
  return {
    id: row.id,
    nickname: row.nickname,
    ageMonths: row.age_months,
    ageRecordedAt: row.age_recorded_at,
    avatarId: isAvatarId(row.avatar_id) ? row.avatar_id : 'orange',
  };
}

/** Checks and cleans an input. Throws a ProfileError that says what was wrong. */
function checked(input: ProfileInput): { nickname: string; ageMonths: number; avatarId: AvatarId } {
  const nickname = normalizeNickname(input.nickname);
  if (!nickname.ok) throw new ProfileError('invalid-nickname');
  if (!isValidAgeMonths(input.ageMonths)) throw new ProfileError('invalid-age');
  if (!isAvatarId(input.avatarId)) throw new ProfileError('invalid-avatar');
  return { nickname: nickname.value, ageMonths: input.ageMonths, avatarId: input.avatarId };
}

export function newProfileId(): string {
  return `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export async function listProfiles(db: Database): Promise<ChildProfile[]> {
  const rows = await db.all<Row>(`SELECT ${COLUMNS} FROM child_profiles ORDER BY sort_order, created_at, id`);
  return rows.map(fromRow);
}

export async function getProfile(db: Database, id: string): Promise<ChildProfile | undefined> {
  const row = await db.first<Row>(`SELECT ${COLUMNS} FROM child_profiles WHERE id = ?`, [id]);
  return row ? fromRow(row) : undefined;
}

async function nicknameTaken(db: Database, nickname: string, exceptId?: string): Promise<boolean> {
  const rows = await db.all<{ id: string; nickname: string }>('SELECT id, nickname FROM child_profiles');
  return rows.some((row) => row.id !== exceptId && sameNickname(row.nickname, nickname));
}

/**
 * Adds a child profile. The first profile becomes the active one. The checks and the insert
 * happen in one transaction, so two quick taps cannot create the same profile twice.
 */
export async function createProfile(
  db: Database,
  input: ProfileInput,
  options: { now?: Date; id?: string } = {},
): Promise<ChildProfile> {
  const clean = checked(input);
  const now = (options.now ?? new Date()).toISOString();
  const id = options.id ?? newProfileId();

  return db.transaction(async (tx) => {
    const count = (await tx.first<{ n: number }>('SELECT COUNT(*) AS n FROM child_profiles'))?.n ?? 0;
    if (!canAddProfile(count)) throw new ProfileError('limit-reached');
    if (await nicknameTaken(tx, clean.nickname)) throw new ProfileError('duplicate-nickname');

    const next =
      (await tx.first<{ n: number }>('SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM child_profiles'))
        ?.n ?? 1;
    await tx.run(
      `INSERT INTO child_profiles
         (id, nickname, age_months, age_recorded_at, avatar_id, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, clean.nickname, clean.ageMonths, now, clean.avatarId, next, now, now],
    );
    await tx.run(
      'UPDATE family SET active_child_id = ?, updated_at = ? WHERE id = 1 AND active_child_id IS NULL',
      [id, now],
    );
    return {
      id,
      nickname: clean.nickname,
      ageMonths: clean.ageMonths,
      ageRecordedAt: now,
      avatarId: clean.avatarId,
    };
  });
}

/** Changes a profile. The age date is reset only when the age itself is changed. */
export async function updateProfile(
  db: Database,
  id: string,
  input: ProfileInput,
  options: { now?: Date } = {},
): Promise<ChildProfile> {
  const clean = checked(input);
  const now = (options.now ?? new Date()).toISOString();

  return db.transaction(async (tx) => {
    const existing = await getProfile(tx, id);
    if (!existing) throw new ProfileError('not-found');
    if (await nicknameTaken(tx, clean.nickname, id)) throw new ProfileError('duplicate-nickname');

    const ageChanged = clean.ageMonths !== existing.ageMonths;
    const recordedAt = ageChanged ? now : existing.ageRecordedAt;
    await tx.run(
      `UPDATE child_profiles
          SET nickname = ?, age_months = ?, age_recorded_at = ?, avatar_id = ?, updated_at = ?
        WHERE id = ?`,
      [clean.nickname, clean.ageMonths, recordedAt, clean.avatarId, now, id],
    );
    return {
      id,
      nickname: clean.nickname,
      ageMonths: clean.ageMonths,
      ageRecordedAt: recordedAt,
      avatarId: clean.avatarId,
    };
  });
}

/**
 * Deletes a profile and everything that belongs to the child, in one transaction: either all of
 * it goes or none of it does. Child data is removed explicitly from each table in
 * CHILD_OWNED_TABLES, and the database's cascade rules are a second safety net. If the deleted
 * child was the active one, the family's active child is cleared.
 */
export async function deleteProfile(db: Database, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    if (!(await getProfile(tx, id))) throw new ProfileError('not-found');
    for (const table of CHILD_OWNED_TABLES) {
      await tx.run(`DELETE FROM ${table} WHERE child_id = ?`, [id]);
    }
    await tx.run('UPDATE family SET active_child_id = NULL WHERE active_child_id = ?', [id]);
    const result = await tx.run('DELETE FROM child_profiles WHERE id = ?', [id]);
    if (result.changes !== 1) throw new ProfileError('not-found');
  });
}

/** Chooses which child is using the app. Pass null to clear the choice. */
export async function setActiveChild(db: Database, id: string | null, now: Date = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    if (id !== null && !(await getProfile(tx, id))) throw new ProfileError('not-found');
    await tx.run('UPDATE family SET active_child_id = ?, updated_at = ? WHERE id = 1', [
      id,
      now.toISOString(),
    ]);
  });
}
