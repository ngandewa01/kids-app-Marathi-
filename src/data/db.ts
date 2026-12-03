/**
 * A small database interface, so the same code runs on the phone (expo-sqlite) and in tests
 * (Node's built-in SQLite). All SQL in the app is hand-written; there is no ORM.
 */

export type SqlValue = string | number | null;
export type SqlParams = readonly SqlValue[];

/** The three things a raw SQLite connection must do. */
export interface SqlDriver {
  /** Runs one or more statements with no parameters and no result. */
  exec(sql: string): Promise<void>;
  /** Runs one statement with parameters. */
  run(sql: string, params: SqlParams): Promise<{ changes: number }>;
  /** Runs one query and returns every row. */
  all(sql: string, params: SqlParams): Promise<Record<string, unknown>[]>;
}

export interface Database {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParams): Promise<{ changes: number }>;
  all<T = Record<string, unknown>>(sql: string, params?: SqlParams): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: SqlParams): Promise<T | undefined>;
  /**
   * Runs `work` inside one transaction: everything inside it is saved together, or none of it is.
   * If `work` throws, all of its changes are undone and the error is passed on. Calls are run one
   * at a time, so two transactions never overlap on the one connection.
   */
  transaction<T>(work: (db: Database) => Promise<T>): Promise<T>;
}

/** Wraps a raw driver with the helpers and the transaction handling. */
export function createDatabase(driver: SqlDriver): Database {
  // Every operation waits for the one before it. This keeps a transaction's statements together.
  let queue: Promise<unknown> = Promise.resolve();
  const inQueue = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task, task);
    queue = result.catch(() => undefined);
    return result;
  };

  // Inside a transaction the work already holds the queue, so it talks to the driver directly.
  const direct: Database = {
    exec: (sql) => driver.exec(sql),
    run: (sql, params = []) => driver.run(sql, params),
    all: async <T>(sql: string, params: SqlParams = []) => (await driver.all(sql, params)) as T[],
    first: async <T>(sql: string, params: SqlParams = []) =>
      (await driver.all(sql, params))[0] as T | undefined,
    transaction: async (work) => work(direct),
  };

  return {
    exec: (sql) => inQueue(() => direct.exec(sql)),
    run: (sql, params) => inQueue(() => direct.run(sql, params)),
    all: <T>(sql: string, params?: SqlParams) => inQueue(() => direct.all<T>(sql, params)),
    first: <T>(sql: string, params?: SqlParams) => inQueue(() => direct.first<T>(sql, params)),
    transaction: <T>(work: (db: Database) => Promise<T>) =>
      inQueue(async () => {
        await driver.exec('BEGIN IMMEDIATE');
        try {
          const result = await work(direct);
          await driver.exec('COMMIT');
          return result;
        } catch (error) {
          await driver.exec('ROLLBACK').catch(() => undefined);
          throw error;
        }
      }),
  };
}
