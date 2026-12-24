import type { Db, SqlValue } from '@/db/types';

const { DatabaseSync } = require('node:sqlite');

/** The app's database, in memory, on Node's own SQLite. */
export function memoryDb() {
  const sqlite = new DatabaseSync(':memory:');
  const db: Db = {
    execAsync: async (sql) => sqlite.exec(sql),
    runAsync: async (sql, params: SqlValue[]) => sqlite.prepare(sql).run(...params),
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
