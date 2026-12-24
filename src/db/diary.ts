// Flat tables that hold one kind of entry each. Fields and columns share a name, camelCase to snake_case.
import type { Tables } from '@/domain/diary';

import { nowIso, type Db, type SqlValue } from './types';
import { upsert } from './upsert';

export type DiaryTable = keyof Tables;
const JSON_FIELDS = new Set(['parts', 'details', 'route', 'weeks']);
const ORDER: Record<DiaryTable, string> = {
  body_metrics: 'local_date, created_at',
  progress_photos: 'local_date DESC, created_at DESC',
  readiness: 'local_date DESC',
  challenges: 'starts_on DESC, created_at DESC',
  foods: 'updated_at DESC',
  meals: 'local_date DESC, created_at',
  intakes: 'local_date DESC, created_at',
  activities: 'started_at DESC',
  program_runs: 'starts_on DESC, created_at DESC',
};

const snake = (name: string) => name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (name: string) => name.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

export async function listEntries<T extends DiaryTable>(db: Db, table: T, since?: string): Promise<Tables[T][]> {
  const rows = await db.getAllAsync<Record<string, SqlValue>>(
    `SELECT * FROM ${table} WHERE deleted_at IS NULL ${since ? 'AND local_date >= ?' : ''} ORDER BY ${ORDER[table]}`,
    since ? [since] : [],
  );
  return rows.map(({ created_at: _c, updated_at: _u, deleted_at: _d, ...row }) =>
    Object.fromEntries(
      Object.entries(row).map(([k, v]) => [camel(k), JSON_FIELDS.has(k) && typeof v === 'string' ? JSON.parse(v) : v]),
    ),
  ) as Tables[T][];
}

export async function saveEntry<T extends DiaryTable>(db: Db, table: T, entry: Tables[T]): Promise<void> {
  const values = Object.fromEntries(
    Object.entries(entry).map(([k, v]) => [snake(k), JSON_FIELDS.has(k) && v != null ? JSON.stringify(v) : v]),
  ) as Record<string, SqlValue>;
  await upsert(db, table, values, nowIso());
}

export async function setEntryDeleted(db: Db, table: DiaryTable, id: string, deleted: boolean): Promise<void> {
  const now = nowIso();
  await db.runAsync(`UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE id = ?`, [deleted ? now : null, now, id]);
}

export async function latestWeightKg(db: Db): Promise<number | null> {
  const row = await db.getFirstAsync<{ base: number }>(
    `SELECT base FROM body_metrics WHERE deleted_at IS NULL AND kind = 'weight'
     ORDER BY local_date DESC, created_at DESC LIMIT 1`,
    [],
  );
  return row?.base ?? null;
}
