import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { CurriculumError, parseCurriculum } from '../../src/content/curriculumChecks';
import {
  AssetSchema,
  CategorySchema,
  FlowTemplateSchema,
  LearningItemSchema,
  LessonSchema,
  PackInfoSchema,
  type Curriculum,
} from '../../src/content/curriculumSchema';

/** Where the authored content lives. One folder per language, plus `shared` for lesson flows. */
export const SOURCE_ROOT = 'content-src';

function readJson(path: string): unknown {
  if (!existsSync(path)) throw new CurriculumError([`missing source file ${path}`]);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new CurriculumError([
      `${path} is not valid JSON: ${error instanceof Error ? error.message : error}`,
    ]);
  }
}

const listFile = <K extends string, S extends z.ZodType>(key: K, schema: S) =>
  z.strictObject({ [key]: z.array(schema) } as Record<K, z.ZodArray<S>>);

function readList<K extends string, S extends z.ZodType>(path: string, key: K, schema: S): z.infer<S>[] {
  const parsed = listFile(key, schema).safeParse(readJson(path));
  if (!parsed.success) {
    throw new CurriculumError(
      parsed.error.issues.map((issue) => `${path}: ${issue.path.join('.') || '(root)'}: ${issue.message}`),
    );
  }
  return (parsed.data as Record<K, z.infer<S>[]>)[key];
}

/**
 * Reads and fully checks one language's authored content. Throws a CurriculumError that lists
 * every problem. Approved artwork must exist as a file in `content-src/<language>/assets/`.
 */
export function readCurriculum(language: string, root = SOURCE_ROOT): Curriculum {
  const dir = join(root, language);
  const packParsed = PackInfoSchema.safeParse(readJson(join(dir, 'pack.json')));
  if (!packParsed.success) {
    throw new CurriculumError(
      packParsed.error.issues.map((i) => `${dir}/pack.json: ${i.path.join('.')}: ${i.message}`),
    );
  }
  if (packParsed.data.language !== language) {
    throw new CurriculumError([
      `${dir}/pack.json says language ${packParsed.data.language}, expected ${language}`,
    ]);
  }

  const curriculum = parseCurriculum({
    pack: packParsed.data,
    categories: readList(join(dir, 'categories.json'), 'categories', CategorySchema),
    items: readList(join(dir, 'items.json'), 'items', LearningItemSchema),
    lessons: readList(join(dir, 'lessons.json'), 'lessons', LessonSchema),
    flows: readList(join(root, 'shared', 'flows.json'), 'flows', FlowTemplateSchema),
    assets: readList(join(dir, 'assets.json'), 'assets', AssetSchema),
  });

  const missingFiles = curriculum.assets
    .filter((asset) => asset.status === 'approved' && !existsSync(join(dir, 'assets', asset.file ?? '')))
    .map((asset) => `approved asset ${asset.id} has no file ${join(dir, 'assets', asset.file ?? '')}`);
  if (missingFiles.length > 0) throw new CurriculumError(missingFiles);
  return curriculum;
}
