import { renameSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { Curriculum } from '../../src/content/curriculumSchema';
import { canonicalJson, hashOf } from './hash';

/** The layout of the content database. The app refuses a layout it does not know (see the installer). */
export const CONTENT_SCHEMA_VERSION = 1;

const SCHEMA = `
  CREATE TABLE content_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

  CREATE TABLE categories (
    id TEXT PRIMARY KEY,
    position INTEGER NOT NULL UNIQUE,
    title TEXT NOT NULL
  );

  CREATE TABLE assets (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('illustration', 'audio')),
    status TEXT NOT NULL CHECK (status IN ('missing', 'approved')),
    asset_key TEXT,
    credit TEXT
  );

  CREATE TABLE items (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES categories (id),
    position INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL,
    visual_kind TEXT NOT NULL CHECK (visual_kind IN ('symbol', 'swatch', 'illustration')),
    visual_value TEXT
  );

  CREATE TABLE item_assets (
    item_id TEXT NOT NULL REFERENCES items (id),
    role TEXT NOT NULL CHECK (role IN ('illustration', 'audio_name', 'audio_symbol')),
    asset_id TEXT NOT NULL REFERENCES assets (id),
    PRIMARY KEY (item_id, role)
  );

  CREATE TABLE flow_templates (id TEXT PRIMARY KEY, title TEXT NOT NULL);

  CREATE TABLE flow_template_steps (
    template_id TEXT NOT NULL REFERENCES flow_templates (id),
    step_key TEXT NOT NULL,
    position INTEGER NOT NULL,
    step_type TEXT NOT NULL CHECK (step_type IN ('welcome', 'present', 'explore', 'practice', 'review', 'completion')),
    activity_type TEXT CHECK (activity_type IS NULL OR activity_type IN ('flashcard', 'explore', 'multiple_choice')),
    params TEXT NOT NULL,
    min_items INTEGER NOT NULL CHECK (min_items >= 0),
    run_if TEXT NOT NULL CHECK (run_if IN ('always', 'has_mistakes')),
    PRIMARY KEY (template_id, step_key),
    UNIQUE (template_id, position)
  );

  CREATE TABLE lessons (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES categories (id),
    position INTEGER NOT NULL UNIQUE,
    title TEXT NOT NULL,
    goal_text TEXT,
    flow_id TEXT NOT NULL REFERENCES flow_templates (id),
    content_hash TEXT NOT NULL
  );

  CREATE TABLE lesson_items (
    lesson_id TEXT NOT NULL REFERENCES lessons (id),
    item_id TEXT NOT NULL REFERENCES items (id),
    position INTEGER NOT NULL,
    PRIMARY KEY (lesson_id, item_id),
    UNIQUE (lesson_id, position)
  );
`;

/** A hash of everything that decides what one lesson is and does. Saved progress records it. */
function lessonHash(curriculum: Curriculum, lessonId: string): string {
  const lesson = curriculum.lessons.find((l) => l.id === lessonId)!;
  const flow = curriculum.flows.find((f) => f.id === lesson.flowId)!;
  const items = lesson.itemIds.map((id) => curriculum.items.find((i) => i.id === id)!);
  return hashOf({ lesson, items, flow });
}

/**
 * Writes the content database. The same content always gives the same file in the same
 * environment: fixed page size, rows in authored order, no dates, no random values.
 * The file is built beside its destination and moved into place only when complete.
 */
export function writeContentDatabase(curriculum: Curriculum, outPath: string): { contentVersion: string } {
  const building = `${outPath}.building`;
  rmSync(building, { force: true });
  const contentVersion = hashOf(curriculum);

  const db = new DatabaseSync(building);
  try {
    db.exec('PRAGMA page_size = 4096');
    db.exec('PRAGMA journal_mode = DELETE');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec(SCHEMA);
    db.exec('BEGIN');

    const meta = db.prepare('INSERT INTO content_meta (key, value) VALUES (?, ?)');
    meta.run('schema_version', String(CONTENT_SCHEMA_VERSION));
    meta.run('content_version', contentVersion);
    meta.run('language', curriculum.pack.language);
    meta.run('review.romanised_ids', curriculum.pack.review.romanisedIds);
    meta.run('review.lesson_titles', curriculum.pack.review.lessonTitles);
    meta.run('review.swatch_colours', curriculum.pack.review.swatchColours);

    const category = db.prepare('INSERT INTO categories (id, position, title) VALUES (?, ?, ?)');
    curriculum.categories.forEach((c, i) => category.run(c.id, i, c.title));

    const asset = db.prepare(
      'INSERT INTO assets (id, kind, status, asset_key, credit) VALUES (?, ?, ?, ?, ?)',
    );
    for (const a of curriculum.assets) asset.run(a.id, a.kind, a.status, a.file ?? null, a.credit ?? null);

    const item = db.prepare(
      'INSERT INTO items (id, category_id, position, name, visual_kind, visual_value) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const itemAsset = db.prepare('INSERT INTO item_assets (item_id, role, asset_id) VALUES (?, ?, ?)');
    curriculum.items.forEach((it, i) => {
      const { visual } = it;
      const value = visual.kind === 'symbol' ? visual.text : visual.kind === 'swatch' ? visual.hex : null;
      item.run(it.id, it.categoryId, i, it.name, visual.kind, value);
      if (visual.kind === 'illustration') itemAsset.run(it.id, 'illustration', visual.assetId);
    });

    const flow = db.prepare('INSERT INTO flow_templates (id, title) VALUES (?, ?)');
    const step = db.prepare(
      `INSERT INTO flow_template_steps
         (template_id, step_key, position, step_type, activity_type, params, min_items, run_if)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const f of curriculum.flows) {
      flow.run(f.id, f.title);
      f.steps.forEach((s, i) => {
        const params = 'params' in s ? canonicalJson(s.params) : '{}';
        step.run(f.id, s.key, i, s.type, 'activity' in s ? s.activity : null, params, s.minItems, s.runIf);
      });
    }

    const lesson = db.prepare(
      `INSERT INTO lessons (id, category_id, position, title, goal_text, flow_id, content_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const lessonItem = db.prepare('INSERT INTO lesson_items (lesson_id, item_id, position) VALUES (?, ?, ?)');
    curriculum.lessons.forEach((l, i) => {
      lesson.run(l.id, l.categoryId, i, l.title, l.goalText ?? null, l.flowId, lessonHash(curriculum, l.id));
      l.itemIds.forEach((itemId, p) => lessonItem.run(l.id, itemId, p));
    });

    db.exec('COMMIT');
    db.exec(`PRAGMA user_version = ${CONTENT_SCHEMA_VERSION}`);
    db.exec('VACUUM');
  } finally {
    db.close();
  }
  rmSync(outPath, { force: true });
  renameSync(building, outPath);
  return { contentVersion };
}
