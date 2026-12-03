import {
  AGE_BANDS,
  AVATARS,
  MAX_PROFILES,
  NICKNAME_MAX_LENGTH,
  ageBand,
  avatarColor,
  canAddProfile,
  currentAgeMonths,
  isAvatarId,
  isValidAgeMonths,
  monthsBetween,
  normalizeNickname,
  sameNickname,
  wholeYears,
  yearsToMonths,
} from '../../src/domain/profile';

describe('nickname', () => {
  test('trims, joins repeated spaces and keeps Marathi text', () => {
    expect(normalizeNickname('  अनघा   ताई ')).toEqual({ ok: true, value: 'अनघा ताई' });
  });

  test('rejects empty and whitespace-only text', () => {
    expect(normalizeNickname('')).toEqual({ ok: false, problem: 'empty' });
    expect(normalizeNickname('   ')).toEqual({ ok: false, problem: 'empty' });
  });

  test('rejects text longer than the limit, counting letters not bytes', () => {
    expect(normalizeNickname('a'.repeat(NICKNAME_MAX_LENGTH)).ok).toBe(true);
    expect(normalizeNickname('a'.repeat(NICKNAME_MAX_LENGTH + 1))).toEqual({
      ok: false,
      problem: 'too-long',
    });
  });

  test('rejects control characters', () => {
    expect(normalizeNickname('a\u0000b')).toEqual({ ok: false, problem: 'invalid-characters' });
    expect(normalizeNickname('a\nb')).toEqual({ ok: false, problem: 'invalid-characters' });
  });

  test('compares nicknames ignoring capitals', () => {
    expect(sameNickname('Anu', 'anu')).toBe(true);
    expect(sameNickname('Anu', 'Anuj')).toBe(false);
  });
});

describe('age', () => {
  test('accepts whole months from 1 to 11 years and nothing else', () => {
    expect(isValidAgeMonths(12)).toBe(true);
    expect(isValidAgeMonths(143)).toBe(true);
    expect(isValidAgeMonths(11)).toBe(false);
    expect(isValidAgeMonths(144)).toBe(false);
    expect(isValidAgeMonths(30.5)).toBe(false);
    expect(isValidAgeMonths('36')).toBe(false);
  });

  test('converts years to months and back', () => {
    expect(yearsToMonths(4)).toBe(48);
    expect(wholeYears(59)).toBe(4);
  });

  test('works out the current age from the age entered and the date it was entered', () => {
    const entered = new Date('2026-01-15T00:00:00Z');
    expect(monthsBetween(entered, new Date('2026-07-01T00:00:00Z'))).toBe(6);
    expect(currentAgeMonths(48, entered, new Date('2026-07-01T00:00:00Z'))).toBe(54);
    expect(currentAgeMonths(48, entered, new Date('2025-01-01T00:00:00Z'))).toBe(48);
  });

  test('puts ages in bands, with the edges of the target range handled', () => {
    expect(ageBand(24)).toBe('2-3');
    expect(ageBand(47)).toBe('2-3');
    expect(ageBand(48)).toBe('4-5');
    expect(ageBand(107)).toBe('6-8');
    expect(ageBand(23)).toBe('below-target');
    expect(ageBand(108)).toBe('above-target');
  });

  test('bands cover the target range with no gaps or overlaps', () => {
    for (let i = 1; i < AGE_BANDS.length; i += 1) {
      expect(AGE_BANDS[i].fromMonths).toBe(AGE_BANDS[i - 1].toMonths + 1);
    }
  });
});

describe('avatars and limits', () => {
  test('avatar ids are unique and recognised', () => {
    expect(new Set(AVATARS.map((a) => a.id)).size).toBe(AVATARS.length);
    expect(isAvatarId('teal')).toBe(true);
    expect(isAvatarId('unknown')).toBe(false);
    expect(avatarColor('unknown')).toBe(AVATARS[0].color);
  });

  test('limits the number of profiles', () => {
    expect(canAddProfile(MAX_PROFILES - 1)).toBe(true);
    expect(canAddProfile(MAX_PROFILES)).toBe(false);
  });
});
