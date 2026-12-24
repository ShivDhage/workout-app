import type { Db } from './types';

/** Which of these body readings are already here. Deleted ones count, so they do not come back. */
export async function knownMetrics(db: Db, ids: string[]): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM body_metrics WHERE id IN (SELECT value FROM json_each(?))',
    [JSON.stringify(ids)],
  );
  return new Set(rows.map((r) => r.id));
}
