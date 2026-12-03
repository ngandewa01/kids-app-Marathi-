// Milestone 3, checkpoint C0 (developer tool). Writes three tiny content databases used to test how
// a bundled content database is installed, replaced and refused. Not part of the product.
//   node scripts/make-content-spike-fixtures.mjs
import { mkdirSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const outDir = 'assets/spikes';
mkdirSync(outDir, { recursive: true });

const fixtures = [
  { file: 'spike-content-v1.db', schema: 1, version: 1, categories: ['swar', 'vyanjan'] },
  { file: 'spike-content-v2.db', schema: 1, version: 2, categories: ['swar', 'vyanjan', 'numbers'] },
  // A layout this app does not understand: it must be refused, never installed.
  { file: 'spike-content-future.db', schema: 99, version: 3, categories: ['swar'] },
];

for (const { file, schema, version, categories } of fixtures) {
  const path = `${outDir}/${file}`;
  rmSync(path, { force: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = DELETE;
    CREATE TABLE content_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE categories (id TEXT PRIMARY KEY, title TEXT NOT NULL);
  `);
  const meta = db.prepare('INSERT INTO content_meta (key, value) VALUES (?, ?)');
  meta.run('schema_version', String(schema));
  meta.run('content_version', String(version));
  meta.run('language', 'mr-IN');
  const cat = db.prepare('INSERT INTO categories (id, title) VALUES (?, ?)');
  for (const id of categories) cat.run(id, id);
  db.close();
  console.log(`wrote ${path} (schema ${schema}, content ${version})`);
}
