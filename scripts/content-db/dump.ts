import { DatabaseSync } from 'node:sqlite';

/**
 * A text dump of a content database: its schema and every row in a fixed order. Two databases with
 * the same dump hold the same content, even if SQLite wrote the files slightly differently (the
 * file header records the SQLite version, which changes between Node releases).
 */
export function dumpDatabase(path: string): string {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const lines: string[] = [];
    lines.push(
      `user_version=${(db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version}`,
    );
    const objects = db
      .prepare("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name")
      .all() as { type: string; name: string; sql: string | null }[];
    for (const object of objects) lines.push(`${object.type} ${object.name}: ${object.sql ?? ''}`);
    for (const table of objects.filter((o) => o.type === 'table')) {
      const columns = db.prepare(`PRAGMA table_info(${table.name})`).all() as { name: string }[];
      const order = columns.map((_, i) => i + 1).join(', ');
      const rows = db.prepare(`SELECT * FROM ${table.name} ORDER BY ${order}`).all();
      lines.push(`-- ${table.name} (${rows.length} rows)`);
      for (const row of rows) lines.push(JSON.stringify(row));
    }
    return lines.join('\n');
  } finally {
    db.close();
  }
}

/** Problems SQLite itself reports: a damaged file or a broken reference. Empty means healthy. */
export function databaseHealthProblems(path: string): string[] {
  try {
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      const problems: string[] = [];
      const integrity = db.prepare('PRAGMA integrity_check').all() as { integrity_check: string }[];
      if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') {
        problems.push(`integrity_check: ${integrity.map((r) => r.integrity_check).join('; ')}`);
      }
      const broken = db.prepare('PRAGMA foreign_key_check').all();
      if (broken.length > 0) problems.push(`foreign_key_check found ${broken.length} broken reference(s)`);
      return problems;
    } finally {
      db.close();
    }
  } catch (error) {
    return [`cannot be read as a database: ${error instanceof Error ? error.message : String(error)}`];
  }
}
