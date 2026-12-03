import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CurriculumError } from '../../src/content/curriculumChecks';
import type { Curriculum } from '../../src/content/curriculumSchema';
import { contentAssetPath } from '../../src/data/content/packNames';
import { lessonAvailabilities } from '../../src/domain/lessonAvailability';
import { artworkRegistryProblems, orphanProblems, REGISTRY_PATH } from './artwork';
import { contentQualityProblems } from './quality';
import { readCurriculum, SOURCE_ROOT } from './source';
import { writeContentDatabase } from './write';

/** The languages that have authored content: every folder in content-src except `shared`. */
export function sourceLanguages(root = SOURCE_ROOT): string[] {
  return readdirSync(root)
    .filter((name) => name !== 'shared' && statSync(join(root, name)).isDirectory())
    .sort();
}

/** Reads, checks and writes one language's content database. */
export function buildPack(
  language: string,
  outPath = contentAssetPath(language),
  root = SOURCE_ROOT,
  registryPath = REGISTRY_PATH,
) {
  const curriculum = readCurriculum(language, root);
  const problems = [
    ...contentQualityProblems(curriculum),
    ...artworkRegistryProblems(curriculum, root, registryPath),
  ];
  if (problems.length > 0) throw new CurriculumError(problems);
  mkdirSync(dirname(outPath), { recursive: true });
  const { contentVersion } = writeContentDatabase(curriculum, outPath);
  return { curriculum, contentVersion, outPath };
}

/** Registry entries that no language pack approves (checked across all packs, so not part of one build). */
export function registryOrphans(languages = sourceLanguages(), root = SOURCE_ROOT): string[] {
  return orphanProblems(languages.map((language) => readCurriculum(language, root)));
}

/** A readable summary for whoever ran the build: sizes, what is unavailable, what needs review. */
export function describeBuild(curriculum: Curriculum, contentVersion: string): string[] {
  const availability = lessonAvailabilities(curriculum);
  const unavailable = curriculum.lessons.filter((l) => !availability.get(l.id)?.available);
  const lines = [
    `language ${curriculum.pack.language}, content version ${contentVersion.slice(0, 12)}`,
    `${curriculum.categories.length} categories, ${curriculum.items.length} items, ${curriculum.lessons.length} lessons`,
    `lessons available now: ${curriculum.lessons.length - unavailable.length}; unavailable until artwork is approved: ${unavailable.length}`,
  ];
  for (const category of curriculum.categories) {
    const missing = unavailable.filter((l) => l.categoryId === category.id);
    if (missing.length > 0)
      lines.push(
        `  ${category.id}: ${missing.length} lesson(s) need ${curriculum.assets.filter((a) => a.id.startsWith(`img.${category.id}.`) && a.status === 'missing').length} illustration(s)`,
      );
  }
  const review = curriculum.pack.review;
  lines.push(
    `review: romanised ids ${review.romanisedIds}, lesson titles ${review.lessonTitles}, swatch colours ${review.swatchColours}`,
  );
  const swatches = curriculum.items.flatMap((i) =>
    i.visual.kind === 'swatch' ? [`${i.name} ${i.visual.hex}`] : [],
  );
  if (swatches.length > 0) lines.push(`swatches: ${swatches.join(', ')}`);
  return lines;
}
