import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ContentInstallError, ensureContentDb } from '../../src/data/content/installer';
import { nodeContentFiles, sha256Of, type FileHooks } from '../../test-support/nodeContentFiles';

/**
 * Milestone 3, checkpoint C0 (moved to the data layer in C1). Runs the installer against real SQLite files on disk, so the checks
 * are real (digest, opens, reads content_meta). It does NOT prove Expo's native file calls on a
 * phone: that is what the developer screen is for.
 */

const FIXTURES = 'assets/spikes';
const V1 = `${FIXTURES}/spike-content-v1.db`;
const V2 = `${FIXTURES}/spike-content-v2.db`;
const FUTURE = `${FIXTURES}/spike-content-future.db`;
const NAME = 'content.mr-IN.db';

const sha = sha256Of;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'content-db-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** The installer's view of this test's folder. */
const files = (bundle: string, hooks: FileHooks = {}) => nodeContentFiles(dir, bundle, hooks);

const installedBytes = () => readFileSync(join(dir, NAME));
const half = (path: string) => readFileSync(path).subarray(0, Math.floor(readFileSync(path).length / 2));

describe('first installation', () => {
  it('installs the bundled database and leaves no temporary file', async () => {
    const result = await ensureContentDb(files(V2), NAME);
    expect(result.status).toBe('installed');
    expect(result.meta).toEqual({ schemaVersion: 1, contentVersion: '2', language: 'mr-IN' });
    expect(installedBytes().equals(readFileSync(V2))).toBe(true);
    expect(existsSync(join(dir, `${NAME}.tmp`))).toBe(false);
  });
});

describe('app restart', () => {
  it('does nothing when the installed copy is already current', async () => {
    await ensureContentDb(files(V2), NAME);
    const second = files(V2);
    const result = await ensureContentDb(second, NAME);
    expect(result.status).toBe('current');
    expect(second.copies).toBe(0);
  });
});

describe('replacing an older content database', () => {
  it('replaces version 1 with version 2', async () => {
    copyFileSync(V1, join(dir, NAME));
    const result = await ensureContentDb(files(V2), NAME);
    expect(result.status).toBe('replaced');
    expect(result.meta.contentVersion).toBe('2');
    expect(installedBytes().equals(readFileSync(V2))).toBe(true);
  });

  it('removes stale journal files of the old copy', async () => {
    copyFileSync(V1, join(dir, NAME));
    writeFileSync(join(dir, `${NAME}-wal`), 'stale');
    writeFileSync(join(dir, `${NAME}-journal`), 'stale');
    await ensureContentDb(files(V2), NAME);
    expect(existsSync(join(dir, `${NAME}-wal`))).toBe(false);
    expect(existsSync(join(dir, `${NAME}-journal`))).toBe(false);
  });
});

describe('user.db is never touched', () => {
  it('leaves user.db byte-for-byte unchanged through install, replace and a failed install', async () => {
    const userPath = join(dir, 'user.db');
    const user = new DatabaseSync(userPath);
    user.exec('CREATE TABLE child_profiles (id TEXT PRIMARY KEY, nickname TEXT)');
    user.exec("INSERT INTO child_profiles VALUES ('c_1', 'Asha'), ('c_2', 'Ravi')");
    user.close();
    const before = sha(readFileSync(userPath));

    await ensureContentDb(files(V1), NAME);
    await ensureContentDb(files(V2), NAME);
    await expect(ensureContentDb(files(FUTURE), NAME)).rejects.toMatchObject({ code: 'unsupported-schema' });
    await ensureContentDb(
      files(V2, {
        copy: () => {
          throw new Error('disk full');
        },
      }),
      NAME,
    );

    expect(sha(readFileSync(userPath))).toBe(before);
    const reopened = new DatabaseSync(userPath, { readOnly: true });
    expect(reopened.prepare('SELECT COUNT(*) AS n FROM child_profiles').get()).toEqual({ n: 2 });
    reopened.close();
  });
});

describe('interrupted or failed copy', () => {
  it('first install interrupted halfway: nothing is installed, nothing is left over, next start recovers', async () => {
    const interrupted = files(V2, {
      copy: (from, to) => {
        writeFileSync(to, half(from));
        throw new Error('killed mid-copy');
      },
    });
    await expect(ensureContentDb(interrupted, NAME)).rejects.toMatchObject({ code: 'copy-failed' });
    expect(existsSync(join(dir, NAME))).toBe(false);
    expect(existsSync(join(dir, `${NAME}.tmp`))).toBe(false);

    expect((await ensureContentDb(files(V2), NAME)).status).toBe('installed');
  });

  it('update interrupted halfway: the older valid copy stays in use and is untouched', async () => {
    copyFileSync(V1, join(dir, NAME));
    const interrupted = files(V2, {
      copy: (from, to) => {
        writeFileSync(to, half(from));
        throw new Error('killed mid-copy');
      },
    });
    const result = await ensureContentDb(interrupted, NAME);
    expect(result).toMatchObject({ status: 'kept-previous', problem: 'copy-failed' });
    expect(result.meta.contentVersion).toBe('1');
    expect(installedBytes().equals(readFileSync(V1))).toBe(true);
    expect((await ensureContentDb(files(V2), NAME)).status).toBe('replaced');
  });

  it('a phone with no free space (the copy fails with ENOSPC) leaves nothing behind and recovers once space is freed', async () => {
    const full = files(V2, {
      copy: (from, to) => {
        writeFileSync(to, half(from));
        throw Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' });
      },
    });
    await expect(ensureContentDb(full, NAME)).rejects.toMatchObject({ code: 'copy-failed' });
    expect(existsSync(join(dir, NAME))).toBe(false);
    expect(existsSync(join(dir, `${NAME}.tmp`))).toBe(false);
    expect((await ensureContentDb(files(V2), NAME)).status).toBe('installed');
  });

  it('a copy that silently writes too little is caught by the digest check', async () => {
    const short = files(V2, { copy: (from, to) => writeFileSync(to, half(from)) });
    await expect(ensureContentDb(short, NAME)).rejects.toMatchObject({ code: 'verify-failed' });
    expect(existsSync(join(dir, NAME))).toBe(false);
    expect(existsSync(join(dir, `${NAME}.tmp`))).toBe(false);
  });

  it('the move failing after the old copy was deleted does not claim the old copy is in use', async () => {
    copyFileSync(V1, join(dir, NAME));
    const failing = files(V2, {
      move: () => {
        rmSync(join(dir, NAME), { force: true }); // some platforms delete the destination first
        throw new Error('move failed');
      },
    });
    await expect(ensureContentDb(failing, NAME)).rejects.toMatchObject({ code: 'copy-failed' });
    expect((await ensureContentDb(files(V2), NAME)).status).toBe('installed');
  });
});

describe('damage left behind by a crash', () => {
  it('repairs a truncated installed copy', async () => {
    writeFileSync(join(dir, NAME), half(V2));
    expect((await ensureContentDb(files(V2), NAME)).status).toBe('repaired');
    expect(installedBytes().equals(readFileSync(V2))).toBe(true);
  });

  it('repairs a file that is not a database at all', async () => {
    writeFileSync(join(dir, NAME), 'this is not sqlite');
    expect((await ensureContentDb(files(V2), NAME)).status).toBe('repaired');
  });

  it('removes a leftover temporary file even when nothing needs installing', async () => {
    await ensureContentDb(files(V2), NAME);
    writeFileSync(join(dir, `${NAME}.tmp`), 'leftover from a crash');
    expect((await ensureContentDb(files(V2), NAME)).status).toBe('current');
    expect(existsSync(join(dir, `${NAME}.tmp`))).toBe(false);
  });

  it('does not trust matching bytes alone: an installed copy with an unsupported layout is refused', async () => {
    copyFileSync(FUTURE, join(dir, NAME));
    await expect(ensureContentDb(files(FUTURE), NAME)).rejects.toMatchObject({ code: 'unsupported-schema' });
  });

  it('does not report "current" for matching bytes that cannot be opened as a database (a broken bundle)', async () => {
    const broken = join(dir, 'broken-bundle.db');
    writeFileSync(broken, 'not a database');
    copyFileSync(broken, join(dir, NAME));
    await expect(ensureContentDb(files(broken), NAME)).rejects.toMatchObject({ code: 'unreadable' });
  });

  it('discards a complete leftover temporary file and installs cleanly (crash between delete and move)', async () => {
    copyFileSync(V2, join(dir, `${NAME}.tmp`));
    const result = await ensureContentDb(files(V2), NAME);
    expect(result.status).toBe('installed');
    expect(existsSync(join(dir, `${NAME}.tmp`))).toBe(false);
  });
});

describe('unsupported content schema', () => {
  it('refuses a newer layout and leaves the installed copy exactly as it was', async () => {
    await ensureContentDb(files(V2), NAME);
    const before = installedBytes();
    const error = await ensureContentDb(files(FUTURE), NAME).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContentInstallError);
    expect((error as ContentInstallError).code).toBe('unsupported-schema');
    expect(installedBytes().equals(before)).toBe(true);
    expect(existsSync(join(dir, `${NAME}.tmp`))).toBe(false);
  });

  it('refuses a newer layout on a first install and installs nothing', async () => {
    await expect(ensureContentDb(files(FUTURE), NAME)).rejects.toMatchObject({ code: 'unsupported-schema' });
    expect(existsSync(join(dir, NAME))).toBe(false);
  });
});

describe('read-only use', () => {
  it('can be read, and refuses writes when query_only is on (Expo has no read-only open option)', async () => {
    await ensureContentDb(files(V2), NAME);
    const db = new DatabaseSync(join(dir, NAME));
    db.exec('PRAGMA query_only = ON');
    expect(db.prepare('SELECT COUNT(*) AS n FROM categories').get()).toEqual({ n: 3 });
    expect(() => db.exec("INSERT INTO categories VALUES ('x', 'x')")).toThrow(/readonly|read-only/i);
    db.close();
  });
});
