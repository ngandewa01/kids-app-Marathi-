import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { lessonAvailabilities } from '../../src/domain/lessonAvailability';
import { contentQualityProblems } from '../../scripts/content-db/quality';
import { marathi } from '../../test-support/lessons';

/** The real authored Marathi content in content-src/. */

const EMOJI = /\p{Extended_Pictographic}|️|[\u{1F1E6}-\u{1F1FF}]/u;
const curriculum = marathi();

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : [path];
  });
}

describe('the Marathi content source', () => {
  it('has the expected size', () => {
    expect(curriculum.categories.map((c) => c.id)).toEqual([
      'swar',
      'vyanjan',
      'numbers',
      'colors',
      'fruits',
      'vegetables',
      'vehicles',
      'birds',
      'animals',
    ]);
    expect(curriculum.items).toHaveLength(111);
    expect(curriculum.lessons).toHaveLength(25);
    expect(curriculum.assets).toHaveLength(43);
  });

  it('contains no emoji anywhere: not in any source file, not in any string of the content', () => {
    for (const file of sourceFiles('content-src')) {
      expect(`${file}: ${EMOJI.test(readFileSync(file, 'utf8'))}`).toBe(`${file}: false`);
    }
    expect(contentQualityProblems(curriculum)).toEqual([]);
  });

  it('writes only valid Devanagari', () => {
    // contentQualityProblems checks every title, name and symbol with the Devanagari validator
    expect(contentQualityProblems(curriculum).filter((p) => /vowel sign|virama|nukta/.test(p))).toEqual([]);
  });

  it('keeps the chart words and writes the candra letters as single characters', () => {
    const symbol = (id: string) => {
      const visual = curriculum.items.find((item) => item.id === id)?.visual;
      return visual?.kind === 'symbol' ? visual.text : undefined;
    };
    const name = (id: string) => curriculum.items.find((item) => item.id === id)?.name;
    expect([symbol('swar.a'), name('swar.a')]).toEqual(['अ', 'अननस']);
    expect([symbol('swar.ai'), name('swar.ai')]).toEqual(['ऐ', 'ऐरावत']);
    expect(symbol('swar.ae')).toBe('\u0972'); // ॲ
  });

  it('groups every item into a lesson of 3 to 6 items from one category', () => {
    const counts = new Map<string, number>();
    for (const lesson of curriculum.lessons) {
      expect(lesson.itemIds.length).toBeGreaterThanOrEqual(3);
      expect(lesson.itemIds.length).toBeLessThanOrEqual(6);
      for (const id of lesson.itemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    expect(curriculum.items.every((item) => counts.get(item.id) === 1)).toBe(true);
  });

  it('keeps romanisations and lesson titles marked as unreviewed until a native speaker has checked them', () => {
    expect(curriculum.pack.review.romanisedIds).toBe('unreviewed');
    expect(curriculum.pack.review.lessonTitles).toBe('unreviewed');
    expect(curriculum.pack.review.swatchColours).toBe('proposed');
  });

  it('uses symbols for letters and numerals, swatches for colours and illustrations for objects', () => {
    const kinds = (category: string) =>
      new Set(curriculum.items.filter((i) => i.categoryId === category).map((i) => i.visual.kind));
    for (const category of ['swar', 'vyanjan', 'numbers'])
      expect(kinds(category)).toEqual(new Set(['symbol']));
    expect(kinds('colors')).toEqual(new Set(['swatch']));
    for (const category of ['fruits', 'vegetables', 'vehicles', 'birds', 'animals']) {
      expect(kinds(category)).toEqual(new Set(['illustration']));
    }
  });

  it('has no approved artwork yet, so object lessons are unavailable', () => {
    expect(curriculum.assets.every((a) => a.status === 'missing' && a.file === undefined)).toBe(true);
    const availability = lessonAvailabilities(curriculum);
    const unavailable = curriculum.lessons.filter((l) => !availability.get(l.id)?.available);
    expect(unavailable).toHaveLength(11);
  });

  it('groups the consonants (व्यंजने) one lesson per row of the printed alphabet chart', () => {
    const letters = new Map(
      curriculum.items.map((i) => [i.id, i.visual.kind === 'symbol' ? i.visual.text : '']),
    );
    const rows = curriculum.lessons
      .filter((l) => l.categoryId === 'vyanjan')
      .map((l) => l.itemIds.map((id) => letters.get(id)).join(' '));
    expect(rows).toEqual([
      'क ख ग घ',
      'च छ ज झ',
      'ट ठ ड ढ ण',
      'त थ द ध न',
      'प फ ब भ म',
      'य र ल व श',
      'ष स ह ळ क्ष ज्ञ',
    ]);
  });

  it('proposes nine distinct colour swatches (listed for the owner to review)', () => {
    const swatches = curriculum.items
      .filter((i) => i.visual.kind === 'swatch')
      .map((i) => [i.id, i.name, i.visual.kind === 'swatch' ? i.visual.hex : ''] as const);
    expect(swatches).toEqual([
      ['colors.red', 'लाल', '#D32F2F'],
      ['colors.blue', 'निळा', '#1976D2'],
      ['colors.green', 'हिरवा', '#388E3C'],
      ['colors.yellow', 'पिवळा', '#FBC02D'],
      ['colors.orange', 'नारिंगी', '#F57C00'],
      ['colors.purple', 'जांभळा', '#7B1FA2'],
      ['colors.brown', 'तपकिरी', '#6D4C41'],
      ['colors.black', 'काळा', '#000000'],
      ['colors.white', 'पांढरा', '#FFFFFF'],
    ]);
  });

  it('uses ids that say what the item is, not where it sits in a list', () => {
    expect(curriculum.items.find((i) => i.id === 'swar.a')?.visual).toEqual({ kind: 'symbol', text: 'अ' });
    expect(curriculum.items.find((i) => i.id === 'vyanjan.ka')?.visual).toEqual({
      kind: 'symbol',
      text: 'क',
    });
    // the old position-based ids (swar-1, vyanjan-1) are not used
    expect(curriculum.items.some((i) => /-\d+$/.test(i.id))).toBe(false);
  });
});
