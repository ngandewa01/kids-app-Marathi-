import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildPack } from '../../scripts/content-db/build';
import { readCurriculum } from '../../scripts/content-db/source';
import { LANGUAGE_PACKS } from '../../src/content/packs';
import { CurriculumError } from '../../src/content/curriculumChecks';
import { createContentDb, type ContentDb } from '../../src/data/content/contentDb';
import { createContentStore } from '../../src/data/content/contentStore';
import { loadCurriculum } from '../../src/data/content/curriculumRepository';
import { ContentInstallError, ensureContentDb, type InstallResult } from '../../src/data/content/installer';
import { contentAssetPath, contentFileName } from '../../src/data/content/packNames';
import { SPIKE_CONTENT_FILE } from '../../src/dev/spikes/contentDb/names';
import { nodeContentFiles } from '../../test-support/nodeContentFiles';

let scratch: string;
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'content-access-'));
});
afterEach(() => rmSync(scratch, { recursive: true, force: true }));

/** A read-only ContentDb over a database file, like the phone's connection with query_only on. */
function openFile(path: string): ContentDb & { state: { closed: number } } {
  const raw = new DatabaseSync(path, { readOnly: true });
  const state = { closed: 0 };
  const db = createContentDb({
    all: async (sql, params) => raw.prepare(sql).all(...params) as Record<string, unknown>[],
    close: async () => {
      state.closed += 1;
      raw.close();
    },
  });
  return { ...db, state };
}

const committed = contentAssetPath('mr-IN');
const FAKE_INSTALL: InstallResult = {
  status: 'installed',
  meta: { schemaVersion: 1, contentVersion: 'x', language: 'mr-IN' },
};

describe('reading the curriculum from the content database', () => {
  it('gives back exactly the curriculum that was authored (source to database to loader)', async () => {
    const out = join(scratch, 'fresh.db');
    buildPack('mr-IN', out);
    const db = openFile(out);
    const loaded = await loadCurriculum(db);
    await db.close();
    expect(loaded.curriculum).toEqual(readCurriculum('mr-IN'));
  });

  it('reads the committed database too, with the content version and each lesson hash', async () => {
    const db = openFile(committed);
    const { curriculum, contentVersion, lessonHashes } = await loadCurriculum(db);
    const meta = await db.first<{ value: string }>(
      "SELECT value FROM content_meta WHERE key = 'content_version'",
    );
    await db.close();
    expect(curriculum.lessons).toHaveLength(25);
    expect(contentVersion).toBe(meta?.value);
    expect(lessonHashes.size).toBe(25);
    expect([...lessonHashes.values()].every((h) => /^[0-9a-f]{64}$/.test(h))).toBe(true);
  });

  it('checks the content again and refuses a database that is not valid content', async () => {
    const tampered = join(scratch, 'tampered.db');
    cpSync(committed, tampered);
    const raw = new DatabaseSync(tampered);
    raw.exec("PRAGMA foreign_keys = OFF; UPDATE lessons SET flow_id = 'nope' WHERE id = 'swar-01'");
    raw.close();
    const db = openFile(tampered);
    await expect(loadCurriculum(db)).rejects.toThrow(CurriculumError);
    await expect(loadCurriculum(db)).rejects.toThrow(/unknown flow nope/);
    await db.close();
  });

  it('refuses a row that breaks the schema', async () => {
    const tampered = join(scratch, 'tampered.db');
    cpSync(committed, tampered);
    const raw = new DatabaseSync(tampered);
    raw.exec("UPDATE items SET visual_kind = 'swatch', visual_value = 'red' WHERE id = 'colors.red'");
    raw.close();
    const db = openFile(tampered);
    await expect(loadCurriculum(db)).rejects.toThrow(/hex/);
    await db.close();
  });

  it('is read-only by construction: the interface has no way to write', () => {
    const db = openFile(committed);
    expect(
      Object.keys(db)
        .filter((key) => key !== 'state')
        .sort(),
    ).toEqual(['all', 'close', 'first']);
    expect('run' in db || 'exec' in db || 'transaction' in db).toBe(false);
  });
});

describe('installing the real generated database with the C0 installer', () => {
  it('installs, reports current on restart, and holds the same content version the loader reads', async () => {
    const files = () => nodeContentFiles(scratch, committed);
    const first = await ensureContentDb(files(), contentFileName('mr-IN'));
    expect(first.status).toBe('installed');
    expect(first.meta.language).toBe('mr-IN');
    expect(first.meta.schemaVersion).toBe(1);
    expect((await ensureContentDb(files(), contentFileName('mr-IN'))).status).toBe('current');

    const db = openFile(join(scratch, contentFileName('mr-IN')));
    const loaded = await loadCurriculum(db);
    await db.close();
    expect(loaded.contentVersion).toBe(first.meta.contentVersion);
  });
});

describe('the content store', () => {
  const openCommitted = async () => ({ db: openFile(committed), install: FAKE_INSTALL });

  it('loads the curriculum and works out which lessons are available, then releases the file', async () => {
    let opened: (ContentDb & { state: { closed: number } }) | undefined;
    const store = createContentStore(async () => {
      opened = openFile(committed);
      return { db: opened, install: FAKE_INSTALL };
    });
    expect(store.getState().status).toBe('idle');
    await store.getState().init('mr-IN');
    const state = store.getState();
    expect(state.status).toBe('ready');
    expect(state.curriculum?.lessons).toHaveLength(25);
    expect([...state.availability.values()].filter((a) => a.available)).toHaveLength(14);
    expect(state.install).toEqual(FAKE_INSTALL);
    expect(opened?.state.closed).toBe(1);
  });

  it('says "unavailable", not "error", for a language that has no learning content', async () => {
    const store = createContentStore(async () => null);
    await store.getState().init('en-IN');
    expect(store.getState()).toMatchObject({ status: 'unavailable', error: null, curriculum: null });
  });

  it('reports an install or read failure as an error state without throwing, and recovers on retry', async () => {
    let attempt = 0;
    const store = createContentStore(async () => {
      attempt += 1;
      if (attempt === 1) throw new Error('unsupported-schema');
      return openCommitted();
    });
    await expect(store.getState().init('mr-IN')).resolves.toBeUndefined();
    expect(store.getState()).toMatchObject({ status: 'error', error: 'unsupported-schema' });
    await store.getState().init('mr-IN');
    expect(store.getState().status).toBe('ready');
    expect(store.getState().error).toBeNull();
  });

  it('tells a parent WHY the lessons are not available: the kind of failure is kept as a code', async () => {
    const failures: [unknown, string][] = [
      [new ContentInstallError('copy-failed'), 'copy-failed'],
      [new ContentInstallError('verify-failed'), 'verify-failed'],
      [new ContentInstallError('unreadable'), 'unreadable'],
      [new ContentInstallError('unsupported-schema'), 'unsupported-schema'],
      [new CurriculumError(['broken']), 'invalid-content'],
      [new Error('something else'), 'unknown'],
      ['not even an error', 'unknown'],
    ];
    for (const [failure, code] of failures) {
      const store = createContentStore(async () => {
        throw failure;
      });
      await store.getState().init('mr-IN');
      expect(store.getState()).toMatchObject({ status: 'error', errorCode: code });
    }
    // and the code is cleared again by a retry that works
    let attempt = 0;
    const store = createContentStore(async () => {
      attempt += 1;
      if (attempt === 1) throw new ContentInstallError('copy-failed');
      return openCommitted();
    });
    await store.getState().init('mr-IN');
    await store.getState().init('mr-IN');
    expect(store.getState()).toMatchObject({ status: 'ready', error: null, errorCode: null });
  });

  it('closes the file even when the content turns out to be invalid', async () => {
    const tampered = join(scratch, 'tampered.db');
    cpSync(committed, tampered);
    const raw = new DatabaseSync(tampered);
    raw.exec("PRAGMA foreign_keys = OFF; UPDATE lessons SET flow_id = 'nope' WHERE id = 'swar-01'");
    raw.close();
    let opened: (ContentDb & { state: { closed: number } }) | undefined;
    const store = createContentStore(async () => {
      opened = openFile(tampered);
      return { db: opened, install: FAKE_INSTALL };
    });
    await store.getState().init('mr-IN');
    expect(store.getState().status).toBe('error');
    expect(opened?.state.closed).toBe(1);
  });

  it('ignores a second init while one is already running', async () => {
    let calls = 0;
    const store = createContentStore(async () => {
      calls += 1;
      return openCommitted();
    });
    await Promise.all([store.getState().init('mr-IN'), store.getState().init('mr-IN')]);
    expect(calls).toBe(1);
  });
});

describe('keeping content and user data apart', () => {
  it('names content files per language, and never gives the C0 spike a production name', () => {
    expect(contentFileName('mr-IN')).toBe('content.mr-IN.db');
    expect(contentFileName('en-IN')).toBe('content.en-IN.db');
    for (const pack of LANGUAGE_PACKS) expect(contentFileName(pack.tag)).not.toBe(SPIKE_CONTENT_FILE);
    expect(SPIKE_CONTENT_FILE).not.toMatch(/^content\.[a-z]{2,3}-[A-Z]{2}\.db$/);
    expect(contentFileName('mr-IN')).not.toBe('user.db');
  });

  it('keeps user-data names out of the content code', () => {
    const dir = 'src/data/content';
    const text = readdirSync(dir)
      .map((file) => readFileSync(join(dir, file), 'utf8'))
      .join('\n');
    expect(text).not.toMatch(/user\.db|child_profiles|child_settings|lesson_progress|CHILD_OWNED_TABLES/);
  });
});
