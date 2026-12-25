import type { Db, SqlValue } from '@/db/types';

const { DatabaseSync } = require('node:sqlite');

/**
 * The app's database on Node's own SQLite. `before(n, sql)` runs ahead of each statement; throwing there stands in for
 * a full disk or the app being killed.
 */
export function openDb(path = ':memory:', before: (n: number, sql: string) => void = () => {}) {
  const sqlite = new DatabaseSync(path);
  let n = 0;
  const step = (sql: string) => before(++n, sql);
  const db: Db = {
    execAsync: async (sql) => (step(sql), sqlite.exec(sql)),
    runAsync: async (sql, params: SqlValue[]) => (step(sql), sqlite.prepare(sql).run(...params)),
    getAllAsync: async (sql, params) => sqlite.prepare(sql).all(...params),
    getFirstAsync: async (sql, params) => sqlite.prepare(sql).get(...params) ?? null,
    withTransactionAsync: async (task) => {
      sqlite.exec('BEGIN');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db, sqlite };
}

export const memoryDb = () => openDb();
