import type { CurriculumAsset } from '../../src/content/curriculumSchema';
import { lessonAvailabilities, lessonAvailability } from '../../src/domain/lessonAvailability';
import { marathi } from '../../test-support/lessons';

const curriculum = marathi();
const items = new Map(curriculum.items.map((i) => [i.id, i]));
const assets = new Map(curriculum.assets.map((a) => [a.id, a]));
const lesson = (id: string) => curriculum.lessons.find((l) => l.id === id)!;

describe('which lessons a child can open', () => {
  it('letters, numerals and colours need no artwork', () => {
    for (const id of ['swar-01', 'vyanjan-03', 'numbers-02', 'colors-01', 'colors-02']) {
      expect(lessonAvailability(lesson(id), items, assets)).toEqual({ available: true });
    }
  });

  it('object lessons are unavailable until their artwork is approved', () => {
    const result = lessonAvailability(lesson('fruits-01'), items, assets);
    expect(result).toEqual({
      available: false,
      reason: 'needs-illustrations',
      missingItemIds: lesson('fruits-01').itemIds,
    });
  });

  it('today exactly the object categories are unavailable: 14 lessons open, 11 not', () => {
    const all = lessonAvailabilities(curriculum);
    const open = curriculum.lessons.filter((l) => all.get(l.id)?.available);
    const closed = curriculum.lessons.filter((l) => !all.get(l.id)?.available);
    expect(open).toHaveLength(14);
    expect(closed).toHaveLength(11);
    expect(new Set(closed.map((l) => l.categoryId))).toEqual(
      new Set(['fruits', 'vegetables', 'vehicles', 'birds', 'animals']),
    );
    expect(new Set(open.map((l) => l.categoryId))).toEqual(new Set(['swar', 'vyanjan', 'numbers', 'colors']));
  });

  it('needs every picture: a lesson with some artwork approved is still unavailable, naming what is missing', () => {
    const [first, ...rest] = lesson('fruits-01').itemIds;
    const approved = new Map(assets);
    const firstVisual = items.get(first)!.visual;
    if (firstVisual.kind !== 'illustration') throw new Error('fruit items use illustrations');
    approved.set(firstVisual.assetId, {
      ...assets.get(firstVisual.assetId)!,
      status: 'approved',
      file: 'x.png',
    } as CurriculumAsset);
    expect(lessonAvailability(lesson('fruits-01'), items, approved)).toEqual({
      available: false,
      reason: 'needs-illustrations',
      missingItemIds: rest,
    });
  });

  it('opens an object lesson once all its artwork is approved, with no change to the lesson or the code', () => {
    const approved = new Map(assets);
    for (const itemId of lesson('fruits-01').itemIds) {
      const visual = items.get(itemId)!.visual;
      if (visual.kind !== 'illustration') throw new Error('fruit items use illustrations');
      approved.set(visual.assetId, {
        ...assets.get(visual.assetId)!,
        status: 'approved',
        file: `${itemId}.png`,
      } as CurriculumAsset);
    }
    expect(lessonAvailability(lesson('fruits-01'), items, approved)).toEqual({ available: true });
  });

  it('treats an item that cannot be found as unavailable rather than guessing', () => {
    const broken = { ...lesson('swar-01'), itemIds: ['swar.a', 'swar.aa', 'swar.does_not_exist'] };
    expect(lessonAvailability(broken, items, assets)).toMatchObject({
      available: false,
      missingItemIds: ['swar.does_not_exist'],
    });
  });
});
