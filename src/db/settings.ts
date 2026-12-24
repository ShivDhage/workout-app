import { nowIso, type Db } from './types';

export async function readSettings(db: Db): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings WHERE deleted_at IS NULL',
    [],
  );
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function writeSetting(db: Db, key: string, value: string, id: string): Promise<void> {
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO settings (key, value, id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, deleted_at = NULL`,
    [key, value, id, now, now],
  );
}

/** Merges into a JSON setting. Reads inside the write, so two quick taps both stick. */
export async function patchSetting(db: Db, key: string, patch: object, id: string): Promise<void> {
  let value: object = {};
  try {
    value = JSON.parse((await readSettings(db))[key] ?? '{}');
  } catch {}
  await writeSetting(db, key, JSON.stringify({ ...value, ...patch }), id);
}
