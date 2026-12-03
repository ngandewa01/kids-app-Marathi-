import { CurriculumSchema, type Curriculum } from './curriculumSchema';

/**
 * Checks that cannot be written as a schema because they compare one list with another: ids that
 * must exist, names that must not repeat, lessons that must be playable. Returns every problem
 * found, so an author sees them all at once. Runs when content is built and when the app loads it.
 */
export function checkCurriculum(curriculum: Curriculum): string[] {
  const problems: string[] = [];
  const add = (message: string) => problems.push(message);

  const duplicates = (label: string, ids: readonly string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) add(`duplicate ${label} id ${id}`);
      seen.add(id);
    }
  };
  duplicates(
    'category',
    curriculum.categories.map((c) => c.id),
  );
  duplicates(
    'item',
    curriculum.items.map((i) => i.id),
  );
  duplicates(
    'lesson',
    curriculum.lessons.map((l) => l.id),
  );
  duplicates(
    'flow',
    curriculum.flows.map((f) => f.id),
  );
  duplicates(
    'asset',
    curriculum.assets.map((a) => a.id),
  );

  const categories = new Map(curriculum.categories.map((c) => [c.id, c]));
  const items = new Map(curriculum.items.map((i) => [i.id, i]));
  const flows = new Map(curriculum.flows.map((f) => [f.id, f]));
  const assets = new Map(curriculum.assets.map((a) => [a.id, a]));

  // Items: a category, a name and a visual that are unique where it matters (a child must be able
  // to tell two answers apart).
  const names = new Set<string>();
  const symbols = new Set<string>();
  const swatches = new Set<string>();
  const assetUse = new Map<string, string>();
  for (const item of curriculum.items) {
    if (!categories.has(item.categoryId)) add(`item ${item.id} is in unknown category ${item.categoryId}`);
    const nameKey = `${item.categoryId}|${item.name}`;
    if (names.has(nameKey)) add(`two items in ${item.categoryId} are both called ${item.name}`);
    names.add(nameKey);

    const { visual } = item;
    if (visual.kind === 'symbol') {
      const key = `${item.categoryId}|${visual.text}`;
      if (symbols.has(key)) add(`two items in ${item.categoryId} share the symbol ${visual.text}`);
      symbols.add(key);
    } else if (visual.kind === 'swatch') {
      const key = `${item.categoryId}|${visual.hex}`;
      if (swatches.has(key)) add(`two items in ${item.categoryId} share the colour ${visual.hex}`);
      swatches.add(key);
    } else {
      if (!assets.has(visual.assetId)) add(`item ${item.id} uses unknown asset ${visual.assetId}`);
      const user = assetUse.get(visual.assetId);
      if (user) add(`asset ${visual.assetId} is used by both ${user} and ${item.id}`);
      assetUse.set(visual.assetId, item.id);
    }
  }
  for (const asset of curriculum.assets) {
    if (!assetUse.has(asset.id)) add(`asset ${asset.id} is not used by any item`);
  }

  // Lessons: real items from the lesson's own category, a real flow, and a flow that can be played.
  const covered = new Set<string>();
  const poolSize = new Map<string, number>();
  for (const item of curriculum.items)
    poolSize.set(item.categoryId, (poolSize.get(item.categoryId) ?? 0) + 1);

  for (const lesson of curriculum.lessons) {
    if (!categories.has(lesson.categoryId))
      add(`lesson ${lesson.id} is in unknown category ${lesson.categoryId}`);
    for (const itemId of lesson.itemIds) {
      const item = items.get(itemId);
      if (!item) add(`lesson ${lesson.id} uses unknown item ${itemId}`);
      else if (item.categoryId !== lesson.categoryId) {
        add(`lesson ${lesson.id} (${lesson.categoryId}) uses ${itemId} from ${item.categoryId}`);
      }
      covered.add(itemId);
    }
    const flow = flows.get(lesson.flowId);
    if (!flow) {
      add(`lesson ${lesson.id} uses unknown flow ${lesson.flowId}`);
      continue;
    }
    const steps = flow.steps.filter((step) => step.minItems <= lesson.itemIds.length);
    if (!steps.some((step) => step.type === 'practice')) {
      add(`lesson ${lesson.id} has too few items for any practice step in flow ${flow.id}`);
    }
    // A question needs enough different answers to choose from, taken from the lesson's category.
    const pool = poolSize.get(lesson.categoryId) ?? 0;
    for (const step of steps) {
      if ((step.type === 'practice' || step.type === 'review') && step.params.choices > pool) {
        add(
          `lesson ${lesson.id}: step ${step.key} needs ${step.params.choices} answers but ${lesson.categoryId} has ${pool} items`,
        );
      }
    }
  }
  for (const item of curriculum.items) {
    if (!covered.has(item.id)) add(`item ${item.id} is not in any lesson`);
  }

  return problems;
}

export class CurriculumError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`The content is not valid:\n  - ${problems.join('\n  - ')}`);
    this.name = 'CurriculumError';
  }
}

/** Checks unknown data against the schema and the cross-checks. Throws a CurriculumError listing everything wrong. */
export function parseCurriculum(data: unknown): Curriculum {
  const result = CurriculumSchema.safeParse(data);
  if (!result.success) {
    throw new CurriculumError(
      result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
    );
  }
  const problems = checkCurriculum(result.data);
  if (problems.length > 0) throw new CurriculumError(problems);
  return result.data;
}
