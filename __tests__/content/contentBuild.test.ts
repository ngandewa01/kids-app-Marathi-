import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { checkContentDatabases, firstDifferences } from '../../scripts/check-content-db';
import { buildPack, sourceLanguages } from '../../scripts/content-db/build';
import { databaseHealthProblems, dumpDatabase } from '../../scripts/content-db/dump';
import { readCurriculum } from '../../scripts/content-db/source';
import { CONTENT_SCHEMA_VERSION } from '../../scripts/content-db/write';
import { contentAssetPath, contentFileName } from '../../src/data/content/packNames';
import { isSupportedSchema } from '../../src/data/content/installer';
import { lessonAvailabilities } from '../../src/domain/lessonAvailability';

let scratch: string;
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'content-build-'));
});
afterEach(() => rmSync(scratch, { recursive: true, force: true }));

/** A copy of content-src/ that a test can change without touching the real source. */
function copySource(): string {
  const root = join(scratch, 'src-copy');
  cpSync('content-src', root, { recursive: true });
  return root;
}
const editJson = (path: string, change: (data: any) => void) => {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  change(data);
  writeFileSync(path, JSON.stringify(data, null, 2));
};

/** A registry file in the real shape, with entries pointing (relative to this temporary file) at the given files. */
const registryFor = (entries: [string, string][]) =>
  [
    '// BEGIN ARTWORK ENTRIES',
    ...entries.map(([id, file]) => `  '${id}': require('${relative(scratch, file)}'),`),
    '// END ARTWORK ENTRIES',
  ].join('\n');

const rows = (path: string, sql: string) => {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    return db.prepare(sql).all() as Record<string, any>[];
  } finally {
    db.close();
  }
};

describe('building the content database', () => {
  it('builds a healthy database with the expected layout and counts', () => {
    const out = join(scratch, 'out.db');
    const { contentVersion } = buildPack('mr-IN', out);
    expect(databaseHealthProblems(out)).toEqual([]);
    const count = (table: string) => rows(out, `SELECT COUNT(*) AS n FROM ${table}`)[0].n;
    expect([
      count('categories'),
      count('items'),
      count('lessons'),
      count('lesson_items'),
      count('assets'),
      count('item_assets'),
    ]).toEqual([9, 111, 25, 111, 43, 43]);
    expect(count('flow_templates')).toBe(1);
    expect(count('flow_template_steps')).toBe(8);
    expect(rows(out, 'PRAGMA user_version')[0].user_version).toBe(CONTENT_SCHEMA_VERSION);
    const meta = Object.fromEntries(
      rows(out, 'SELECT key, value FROM content_meta').map((r) => [r.key, r.value]),
    );
    expect(meta.schema_version).toBe(String(CONTENT_SCHEMA_VERSION));
    expect(meta.language).toBe('mr-IN');
    expect(meta.content_version).toBe(contentVersion);
    expect(contentVersion).toMatch(/^[0-9a-f]{64}$/);
    expect(meta['review.romanised_ids']).toBe('unreviewed');
    expect(
      isSupportedSchema({ schemaVersion: Number(meta.schema_version), contentVersion, language: 'mr-IN' }),
    ).toBe(true);
  });

  it('identifies flow steps by key, with order as a separate column', () => {
    const out = join(scratch, 'out.db');
    buildPack('mr-IN', out);
    const steps = rows(
      out,
      'SELECT step_key, position, step_type, min_items, run_if FROM flow_template_steps ORDER BY position',
    );
    expect(steps.map((s) => s.step_key)).toEqual([
      'welcome',
      'introduction',
      'look_listen',
      'explore',
      'guided_practice',
      'independent_practice',
      'review',
      'completion',
    ]);
    expect(steps.find((s) => s.step_key === 'review')).toMatchObject({ run_if: 'has_mistakes' });
    expect(steps.find((s) => s.step_key === 'explore')).toMatchObject({ min_items: 4 });
    const primaryKey = rows(out, 'PRAGMA table_info(flow_template_steps)')
      .filter((c) => c.pk > 0)
      .map((c) => c.name);
    expect(primaryKey).toEqual(['template_id', 'step_key']);
  });

  it('keeps user progress out: the content database has no child or progress table', () => {
    const out = join(scratch, 'out.db');
    buildPack('mr-IN', out);
    const tables = rows(out, "SELECT name FROM sqlite_master WHERE type = 'table'").map((r) => r.name);
    expect(tables.filter((t) => /child|progress|profile|family|setting/.test(t))).toEqual([]);
  });

  it('is deterministic: the same source gives the same file, byte for byte', () => {
    const a = join(scratch, 'a.db');
    const b = join(scratch, 'b.db');
    buildPack('mr-IN', a);
    buildPack('mr-IN', b);
    expect(readFileSync(a).equals(readFileSync(b))).toBe(true);
    expect(dumpDatabase(a)).toBe(dumpDatabase(b));
  });

  it('records a content version that changes when the content changes', () => {
    const root = copySource();
    const before = buildPack('mr-IN', join(scratch, 'before.db'), root).contentVersion;
    editJson(join(root, 'mr-IN', 'items.json'), (d) => (d.items[0].name = 'अननसा'));
    const after = buildPack('mr-IN', join(scratch, 'after.db'), root).contentVersion;
    expect(after).not.toBe(before);
  });

  it('records a hash per lesson that changes only for the lessons that were edited', () => {
    const root = copySource();
    const before = join(scratch, 'before.db');
    const after = join(scratch, 'after.db');
    buildPack('mr-IN', before, root);
    editJson(
      join(root, 'mr-IN', 'items.json'),
      (d) => (d.items.find((i: any) => i.id === 'swar.a').name = 'अननसा'),
    );
    buildPack('mr-IN', after, root);
    const hashes = (path: string) =>
      Object.fromEntries(
        rows(path, 'SELECT id, content_hash FROM lessons').map((r) => [r.id, r.content_hash]),
      );
    const [h1, h2] = [hashes(before), hashes(after)];
    const changed = Object.keys(h1).filter((id) => h1[id] !== h2[id]);
    expect(changed).toEqual(['swar-01']);
  });
});

describe('rejecting bad content at build time', () => {
  it('refuses emoji in learning content', () => {
    const root = copySource();
    editJson(join(root, 'mr-IN', 'items.json'), (d) => (d.items[0].name = 'अननस 🍍'));
    expect(() => buildPack('mr-IN', join(scratch, 'x.db'), root)).toThrow(/emoji/);
  });

  it('refuses Devanagari that cannot be written', () => {
    const root = copySource();
    editJson(join(root, 'mr-IN', 'items.json'), (d) => (d.items[1].name = 'ाआवळा'));
    expect(() => buildPack('mr-IN', join(scratch, 'x.db'), root)).toThrow(/vowel sign/);
  });

  it('lists every problem it finds, not only the first', () => {
    const root = copySource();
    editJson(join(root, 'mr-IN', 'lessons.json'), (d) => {
      d.lessons[0].flowId = 'nope';
      d.lessons[1].itemIds[0] = 'swar.nope';
    });
    expect(() => buildPack('mr-IN', join(scratch, 'x.db'), root)).toThrow(
      /unknown flow nope[\s\S]*unknown item swar\.nope/,
    );
  });

  it('refuses approved artwork that has no file', () => {
    const root = copySource();
    editJson(join(root, 'mr-IN', 'assets.json'), (d) =>
      Object.assign(d.assets[0], { status: 'approved', file: 'apple.png' }),
    );
    expect(() => buildPack('mr-IN', join(scratch, 'x.db'), root)).toThrow(/has no file/);
  });

  it('refuses a source file with a misspelled field', () => {
    const root = copySource();
    editJson(join(root, 'mr-IN', 'items.json'), (d) => (d.items[0].nmae = 'x'));
    expect(() => buildPack('mr-IN', join(scratch, 'x.db'), root)).toThrow();
  });
});

describe('approving artwork is a content change only', () => {
  it('opens the fruit lesson once its four pictures are approved and present', () => {
    const root = copySource();
    const lessonItems: string[] = JSON.parse(
      readFileSync(join(root, 'mr-IN', 'lessons.json'), 'utf8'),
    ).lessons.find((l: any) => l.id === 'fruits-01').itemIds;
    const assetIds = lessonItems.map((id) => `img.${id}`);
    mkdirSync(join(root, 'mr-IN', 'assets'));
    for (const id of assetIds) writeFileSync(join(root, 'mr-IN', 'assets', `${id}.png`), 'png');
    editJson(join(root, 'mr-IN', 'assets.json'), (d) => {
      for (const asset of d.assets) {
        if (assetIds.includes(asset.id))
          Object.assign(asset, { status: 'approved', file: `${asset.id}.png` });
      }
    });
    const out = join(scratch, 'art.db');
    const registry = join(scratch, 'registry.ts');
    writeFileSync(
      registry,
      registryFor(assetIds.map((id) => [id, join(root, 'mr-IN', 'assets', `${id}.png`)])),
    );
    const { curriculum } = buildPack('mr-IN', out, root, registry);
    const availability = lessonAvailabilities(curriculum);
    expect(availability.get('fruits-01')).toEqual({ available: true });
    expect(availability.get('fruits-02')).toMatchObject({ available: false });
    expect(rows(out, "SELECT asset_key FROM assets WHERE id = 'img.fruits.apple'")[0].asset_key).toBe(
      'img.fruits.apple.png',
    );
  });
});

describe('approved artwork must be registered for the app', () => {
  it('fails the build when an approved picture is not in the artwork registry', () => {
    const root = copySource();
    mkdirSync(join(root, 'mr-IN', 'assets'));
    writeFileSync(join(root, 'mr-IN', 'assets', 'apple.png'), 'png');
    editJson(join(root, 'mr-IN', 'assets.json'), (d) => {
      Object.assign(
        d.assets.find((a: any) => a.id === 'img.fruits.apple'),
        { status: 'approved', file: 'apple.png' },
      );
    });
    // the real (empty) registry is used: the file exists, so only the missing registration can fail the build
    expect(() => buildPack('mr-IN', join(scratch, 'x.db'), root)).toThrow(
      /img\.fruits\.apple is not in the artwork registry/,
    );
  });
});

describe('the committed database matches its source (the CI drift check)', () => {
  it('has a committed database for every language in content-src, and no orphans', () => {
    expect(sourceLanguages()).toEqual(['mr-IN']);
    expect(existsSync(contentAssetPath('mr-IN'))).toBe(true);
    expect(contentAssetPath('mr-IN')).toBe(`assets/content/${contentFileName('mr-IN')}`);
  });

  it('is healthy and equal to a fresh build of the source', () => {
    expect(databaseHealthProblems(contentAssetPath('mr-IN'))).toEqual([]);
    expect(checkContentDatabases()).toEqual([]);
  });

  it('notices when the source is edited but the database is not rebuilt', () => {
    const root = copySource();
    editJson(join(root, 'mr-IN', 'items.json'), (d) => (d.items[0].name = 'अननसा'));
    const stale = join(scratch, 'stale');
    mkdirSync(stale);
    buildPack('mr-IN', join(stale, contentFileName('mr-IN')), root);
    // the source on disk is the real one, so a database built from the edited copy is out of date
    const problems = checkContentDatabases(['mr-IN'], stale);
    expect(problems.join('\n')).toMatch(/does not match content-src\/mr-IN/);
    expect(problems.join('\n')).toMatch(/npm run content:build/);
  });

  it('notices a missing committed database and one with no source', () => {
    const empty = join(scratch, 'empty');
    mkdirSync(empty);
    expect(checkContentDatabases(['mr-IN'], empty).join('\n')).toMatch(/is missing/);
    cpSync(contentAssetPath('mr-IN'), join(empty, 'content.xx-XX.db'));
    expect(checkContentDatabases(['mr-IN'], empty).join('\n')).toMatch(/content\.xx-XX\.db has no source/);
  });

  it('reports the first differing lines in a readable way', () => {
    expect(firstDifferences('a\nb\nc', 'a\nX\nc')).toEqual(['line 2\n    committed: b\n    source:    X']);
    expect(firstDifferences('a', 'a')).toEqual([]);
  });

  it('reports a damaged committed file as a problem instead of crashing', () => {
    const dir = join(scratch, 'damaged');
    mkdirSync(dir);
    const path = join(dir, contentFileName('mr-IN'));
    writeFileSync(path, readFileSync(contentAssetPath('mr-IN')).subarray(0, 5000));
    expect(checkContentDatabases(['mr-IN'], dir).join('\n')).toMatch(
      /content\.mr-IN\.db: .*(integrity_check|cannot be read)/,
    );
    writeFileSync(path, 'not a database');
    expect(checkContentDatabases(['mr-IN'], dir).join('\n')).toMatch(/cannot be read as a database/);
  });

  it('reads the same curriculum from source that the committed database was built from', () => {
    const fromSource = readCurriculum('mr-IN');
    const out = join(scratch, 'fresh.db');
    buildPack('mr-IN', out);
    expect(dumpDatabase(out)).toBe(dumpDatabase(contentAssetPath('mr-IN')));
    expect(fromSource.lessons).toHaveLength(25);
  });
});
