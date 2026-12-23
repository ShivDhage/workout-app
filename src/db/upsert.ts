import type { Db, SqlValue } from './types';

/** Writes rows that are new or different, and revives any that had been soft deleted. */
export async function upsert(db: Db, table: string, values: Record<string, SqlValue>, now: string) {
  const columns = Object.keys(values);
  const updates = columns.filter((c) => c !== 'id');
  await db.runAsync(
    `INSERT INTO ${table} (${columns.join(', ')}, created_at, updated_at)
     VALUES (${columns.map(() => '?').join(', ')}, ?, ?)
     ON CONFLICT(id) DO UPDATE SET ${updates.map((c) => `${c} = excluded.${c}`).join(', ')},
       updated_at = excluded.updated_at, deleted_at = NULL
     WHERE ${updates.map((c) => `${table}.${c} IS NOT excluded.${c}`).join(' OR ')} OR ${table}.deleted_at IS NOT NULL`,
    [...columns.map((c) => values[c]), now, now],
  );
}

/** Soft deletes the children of a parent that are no longer kept. */
export async function prune(db: Db, table: string, where: string, parent: string, keep: string[], now: string) {
  await db.runAsync(
    `UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE deleted_at IS NULL AND ${where}
     AND id NOT IN (${keep.map(() => '?').join(', ')})`,
    [now, now, parent, ...keep],
  );
}

export function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(key(row));
    if (list) list.push(row);
    else map.set(key(row), [row]);
  }
  return map;
}
