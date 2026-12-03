import type { CurriculumAsset, Curriculum, LearningItem, Lesson } from '../content/curriculumSchema';

/**
 * Whether a lesson can be shown to a child.
 *
 * A letter or a numeral is shown as a symbol and a colour as a swatch, so those lessons need no
 * artwork. A lesson about objects (fruits, animals ...) needs a picture of each object. Until
 * that artwork is approved the lesson is unavailable. Reading the object's name is NOT offered as a
 * substitute for recognising a picture, so there is deliberately no fallback mode.
 * Approving the artwork (content data, not code) makes the lesson available.
 */
export type Availability =
  { available: true } | { available: false; reason: 'needs-illustrations'; missingItemIds: string[] };

export function lessonAvailability(
  lesson: Lesson,
  items: ReadonlyMap<string, LearningItem>,
  assets: ReadonlyMap<string, CurriculumAsset>,
): Availability {
  const missingItemIds = lesson.itemIds.filter((itemId) => {
    const visual = items.get(itemId)?.visual;
    if (!visual) return true; // an unknown item cannot be shown
    if (visual.kind !== 'illustration') return false;
    return assets.get(visual.assetId)?.status !== 'approved';
  });
  return missingItemIds.length === 0
    ? { available: true }
    : { available: false, reason: 'needs-illustrations', missingItemIds };
}

/** The availability of every lesson, by lesson id. */
export function lessonAvailabilities(curriculum: Curriculum): Map<string, Availability> {
  const items = new Map(curriculum.items.map((item) => [item.id, item]));
  const assets = new Map(curriculum.assets.map((asset) => [asset.id, asset]));
  return new Map(curriculum.lessons.map((lesson) => [lesson.id, lessonAvailability(lesson, items, assets)]));
}
