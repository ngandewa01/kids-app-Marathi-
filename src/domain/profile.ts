/**
 * Rules for child profiles. Pure logic: no storage, no screens.
 *
 * A profile holds the least information that works: a nickname, an age and an avatar choice.
 * Age is stored in months, as of the day it was entered, so the app can work out the current age
 * later and so age bands can be refined without changing stored data.
 */

export const MAX_PROFILES = 6;
export const NICKNAME_MAX_LENGTH = 20;

/** Ages the app accepts, in months (1 to 11 years). The product's target is narrower. */
export const AGE_MONTHS_LIMITS = { min: 12, max: 143 } as const;
/** The product's target audience, in months (2 to 8 years). */
export const TARGET_AGE_MONTHS = { min: 24, max: 107 } as const;
/** Ages offered when a parent picks one, in whole years. */
export const AGE_CHOICES_YEARS: readonly number[] = [2, 3, 4, 5, 6, 7, 8];

/**
 * Placeholder avatars: a colour per choice, until approved artwork exists. The id is what is
 * stored, so artwork can replace the colour later without changing saved data.
 */
export const AVATARS = [
  { id: 'orange', color: '#FF7043' },
  { id: 'teal', color: '#26A69A' },
  { id: 'pink', color: '#EC407A' },
  { id: 'blue', color: '#42A5F5' },
  { id: 'green', color: '#66BB6A' },
  { id: 'purple', color: '#AB47BC' },
  { id: 'yellow', color: '#FBC02D' },
  { id: 'red', color: '#E53935' },
] as const;

export type AvatarId = (typeof AVATARS)[number]['id'];

export function isAvatarId(value: unknown): value is AvatarId {
  return AVATARS.some((avatar) => avatar.id === value);
}

export function avatarColor(id: string): string {
  return AVATARS.find((avatar) => avatar.id === id)?.color ?? AVATARS[0].color;
}

export type NicknameProblem = 'empty' | 'too-long' | 'invalid-characters';

export type NicknameResult = { ok: true; value: string } | { ok: false; problem: NicknameProblem };

/** Letters from any language are fine. Control characters and line separators are not. */
const CONTROL_CHARACTERS = /[\p{Cc}\p{Zl}\p{Zp}]/u;

/** Trims, joins repeated spaces and normalises the text, then checks length and characters. */
export function normalizeNickname(raw: string): NicknameResult {
  if (CONTROL_CHARACTERS.test(raw)) return { ok: false, problem: 'invalid-characters' };
  const value = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (value.length === 0) return { ok: false, problem: 'empty' };
  if (Array.from(value).length > NICKNAME_MAX_LENGTH) return { ok: false, problem: 'too-long' };
  return { ok: true, value };
}

export function isValidAgeMonths(months: unknown): months is number {
  return (
    typeof months === 'number' &&
    Number.isInteger(months) &&
    months >= AGE_MONTHS_LIMITS.min &&
    months <= AGE_MONTHS_LIMITS.max
  );
}

export function yearsToMonths(years: number): number {
  return Math.round(years * 12);
}

/** Whole months between two dates (calendar months, ignoring the day of the month). */
export function monthsBetween(from: Date, to: Date): number {
  return (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
}

/** The child's age now, from the age entered and the date it was entered. Never negative. */
export function currentAgeMonths(ageMonths: number, recordedAt: Date, now: Date): number {
  return ageMonths + Math.max(0, monthsBetween(recordedAt, now));
}

export function wholeYears(months: number): number {
  return Math.floor(months / 12);
}

/**
 * Age bands for choosing content. The bands are data, so finer ones can be added later without
 * touching stored ages.
 */
export const AGE_BANDS = [
  { id: '2-3', fromMonths: 24, toMonths: 47 },
  { id: '4-5', fromMonths: 48, toMonths: 71 },
  { id: '6-8', fromMonths: 72, toMonths: 107 },
] as const;

export type AgeBandId = (typeof AGE_BANDS)[number]['id'] | 'below-target' | 'above-target';

export function ageBand(months: number): AgeBandId {
  if (months < TARGET_AGE_MONTHS.min) return 'below-target';
  if (months > TARGET_AGE_MONTHS.max) return 'above-target';
  return AGE_BANDS.find((band) => months >= band.fromMonths && months <= band.toMonths)!.id;
}

export function canAddProfile(existingCount: number): boolean {
  return existingCount < MAX_PROFILES;
}

/** Two nicknames count as the same when they match ignoring capital letters. */
export function sameNickname(a: string, b: string): boolean {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase();
}
