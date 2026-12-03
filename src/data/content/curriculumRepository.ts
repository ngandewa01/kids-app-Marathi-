import { parseCurriculum } from '../../content/curriculumChecks';
import type { Curriculum } from '../../content/curriculumSchema';
import type { ContentDb } from './contentDb';

type Row = Record<string, string | number | null>;

export type LoadedCurriculum = {
  curriculum: Curriculum;
  /** Hash of the whole database's content. */
  contentVersion: string;
  /** Hash of each lesson's definition, by lesson id. Saved progress will record it. */
  lessonHashes: ReadonlyMap<string, string>;
};

/**
 * Reads the whole curriculum out of a content database and checks it again: the same schema and
 * cross-checks that ran when it was built. It is small, so it is read once into memory.
 * Throws a CurriculumError if the database is not valid content.
 */
export async function loadCurriculum(db: ContentDb): Promise<LoadedCurriculum> {
  const meta = new Map(
    (await db.all<{ key: string; value: string }>('SELECT key, value FROM content_meta')).map((r) => [
      r.key,
      r.value,
    ]),
  );

  const categories = await db.all<Row>('SELECT id, title FROM categories ORDER BY position');
  const items = await db.all<Row>(
    `SELECT i.id, i.category_id, i.name, i.visual_kind, i.visual_value, a.asset_id
       FROM items i
       LEFT JOIN item_assets a ON a.item_id = i.id AND a.role = 'illustration'
      ORDER BY i.position`,
  );
  const assets = await db.all<Row>('SELECT id, kind, status, asset_key, credit FROM assets ORDER BY rowid');
  const templates = await db.all<Row>('SELECT id, title FROM flow_templates ORDER BY rowid');
  const steps = await db.all<Row>(
    `SELECT template_id, step_key, step_type, activity_type, params, min_items, run_if
       FROM flow_template_steps ORDER BY template_id, position`,
  );
  const lessons = await db.all<Row>(
    'SELECT id, category_id, title, goal_text, flow_id, content_hash FROM lessons ORDER BY position',
  );
  const lessonItems = await db.all<Row>(
    'SELECT lesson_id, item_id FROM lesson_items ORDER BY lesson_id, position',
  );

  const curriculum = parseCurriculum({
    pack: {
      language: meta.get('language'),
      review: {
        romanisedIds: meta.get('review.romanised_ids'),
        lessonTitles: meta.get('review.lesson_titles'),
        swatchColours: meta.get('review.swatch_colours'),
      },
    },
    categories: categories.map((c) => ({ id: c.id, title: c.title })),
    items: items.map((i) => ({
      id: i.id,
      categoryId: i.category_id,
      name: i.name,
      visual:
        i.visual_kind === 'symbol'
          ? { kind: 'symbol', text: i.visual_value }
          : i.visual_kind === 'swatch'
            ? { kind: 'swatch', hex: i.visual_value }
            : { kind: 'illustration', assetId: i.asset_id },
    })),
    assets: assets.map((a) => ({
      id: a.id,
      kind: a.kind,
      status: a.status,
      ...(a.asset_key !== null ? { file: a.asset_key } : {}),
      ...(a.credit !== null ? { credit: a.credit } : {}),
    })),
    flows: templates.map((t) => ({
      id: t.id,
      title: t.title,
      steps: steps
        .filter((s) => s.template_id === t.id)
        .map((s) => ({
          key: s.step_key,
          type: s.step_type,
          ...(s.activity_type !== null ? { activity: s.activity_type } : {}),
          ...(s.params !== '{}' ? { params: JSON.parse(String(s.params)) as unknown } : {}),
          minItems: s.min_items,
          runIf: s.run_if,
        })),
    })),
    lessons: lessons.map((l) => ({
      id: l.id,
      categoryId: l.category_id,
      title: l.title,
      ...(l.goal_text !== null ? { goalText: l.goal_text } : {}),
      itemIds: lessonItems.filter((li) => li.lesson_id === l.id).map((li) => li.item_id),
      flowId: l.flow_id,
    })),
  });

  return {
    curriculum,
    contentVersion: meta.get('content_version') ?? '',
    lessonHashes: new Map(lessons.map((l) => [String(l.id), String(l.content_hash)])),
  };
}
