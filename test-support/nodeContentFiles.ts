import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ContentFiles, ContentMeta } from '../src/data/content/installer';

export type FileHooks = {
  copy?: (from: string, to: string) => void;
  move?: (from: string, to: string) => void;
};

export const sha256Of = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

/**
 * The content installer's view of a folder on disk, backed by Node's file system and SQLite, so the
 * installer's logic is exercised on real files. Hooks let a test damage a copy or fail a move.
 */
export function nodeContentFiles(
  dir: string,
  bundle: string,
  hooks: FileHooks = {},
): ContentFiles & { copies: number } {
  const path = (name: string) => join(dir, name);
  const state = { copies: 0 };
  return {
    get copies() {
      return state.copies;
    },
    bundledDigest: async () => sha256Of(readFileSync(bundle)),
    copyBundledTo: async (name) => {
      state.copies += 1;
      (hooks.copy ?? copyFileSync)(bundle, path(name));
    },
    digest: async (name) => (existsSync(path(name)) ? sha256Of(readFileSync(path(name))) : null),
    move: async (from, to) => (hooks.move ?? renameSync)(path(from), path(to)),
    remove: async (name) => rmSync(path(name), { force: true }),
    readMeta: async (name): Promise<ContentMeta> => {
      const db = new DatabaseSync(path(name), { readOnly: true });
      try {
        const rows = db.prepare('SELECT key, value FROM content_meta').all() as {
          key: string;
          value: string;
        }[];
        const get = (key: string) => rows.find((row) => row.key === key)?.value;
        return {
          schemaVersion: Number(get('schema_version')),
          contentVersion: get('content_version') ?? '',
          language: get('language') ?? '',
        };
      } finally {
        db.close();
      }
    },
  };
}
