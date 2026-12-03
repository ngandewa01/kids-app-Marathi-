import type { SqlParams } from '../db';

/**
 * Read access to a content database, and nothing else: no run, no exec, no transaction. The
 * content database is never written to by the app (and is opened with query_only as well).
 * Anything belonging to a child lives in a separate database and never in here.
 */
export interface ContentDb {
  all<T = Record<string, unknown>>(sql: string, params?: SqlParams): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: SqlParams): Promise<T | undefined>;
  close(): Promise<void>;
}

/** What a raw connection must provide for reading. */
export type ReadDriver = {
  all(sql: string, params: SqlParams): Promise<Record<string, unknown>[]>;
  close(): Promise<void>;
};

export function createContentDb(driver: ReadDriver): ContentDb {
  const all = async <T>(sql: string, params: SqlParams = []) => (await driver.all(sql, params)) as T[];
  return {
    all,
    first: async <T>(sql: string, params: SqlParams = []) => (await all<T>(sql, params))[0],
    close: () => driver.close(),
  };
}
