// Backup is every row of every table, so a restore matches the original.
import { MIGRATIONS, REPAIR_TIMED } from './migrations';
import { nowIso, type Db, type SqlValue } from './types';

/** Parents before children. */
export const TABLES = [
  'exercises',
  'exercise_media',
  'workouts',
  'workout_groups',
  'workout_exercises',
  'planned_sets',
  'sessions',
  'session_exercises',
  'session_sets',
  'schedule_rules',
  'schedule_overrides',
  'body_metrics',
  'progress_photos',
  'readiness',
  'challenges',
  'foods',
  'meals',
  'intakes',
  'activities',
  'program_runs',
  'settings',
] as const;

/** The tables each version of the database added. A backup without one of its own is not whole. */
export const SINCE: [number, readonly (typeof TABLES)[number][]][] = [
  [1, ['exercises', 'exercise_media', 'workouts', 'workout_groups', 'workout_exercises', 'planned_sets', 'settings']],
  [2, ['sessions', 'session_exercises', 'session_sets']],
  [3, ['schedule_rules', 'schedule_overrides']],
  [
    7,
    [
      'body_metrics',
      'progress_photos',
      'readiness',
      'challenges',
      'foods',
      'meals',
      'intakes',
      'activities',
      'program_runs',
    ],
  ],
];

type Row = Record<string, SqlValue>;
export type Backup = { app: 'workout-app'; schema: number; exportedAt: string; tables: Record<string, Row[]> };

/**
 * Says what is really in the database: its own version and tables. They differ from this app's when an update failed or
 * a newer version was used, which is when a backup matters most.
 */
export async function exportBackup(db: Db): Promise<Backup> {
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const names = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`,
    [],
  );
  const tables: Record<string, Row[]> = {};
  for (const { name } of names) tables[name] = await db.getAllAsync<Row>(`SELECT * FROM "${name}"`, []);
  return { app: 'workout-app', schema: version?.user_version ?? 0, exportedAt: nowIso(), tables };
}

export function parseBackup(text: string): Backup {
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a backup: it is not valid JSON.');
  }
  if (data?.app !== 'workout-app' || typeof data.tables !== 'object' || data.tables === null)
    throw new Error('This file is not a Workout backup.');
  if (!Number.isInteger(data.schema) || data.schema < 1) throw new Error(DAMAGED);
  if (data.schema > MIGRATIONS.length)
    throw new Error('This backup is from a newer version of the app. Update the app first.');
  const isRow = (row: unknown) => typeof row === 'object' && row !== null && !Array.isArray(row);
  for (const rows of Object.values(data.tables))
    if (!Array.isArray(rows) || !rows.every(isRow)) throw new Error(DAMAGED);
  // Restoring replaces everything, so a part that is missing would be a part that is lost.
  const missing = SINCE.some(([version, names]) => version <= data.schema && names.some((t) => !data.tables[t]));
  if (missing || data.tables.exercises.length === 0) throw new Error(DAMAGED);
  return data;
}
const DAMAGED = 'This backup is not complete, so it was not restored. Nothing in the app has changed.';

export function describeBackup(backup: Backup) {
  const live = (t: string) => (backup.tables[t] ?? []).filter((r) => r.deleted_at == null);
  return {
    exportedAt: backup.exportedAt,
    workouts: live('workouts').length,
    sessions: live('sessions').filter((r) => r.status === 'finished').length,
    customExercises: live('exercises').filter((r) => r.is_custom === 1).length,
  };
}

/** Replaces everything in one transaction. Column names come from the database, never from the file. */
export async function restoreBackup(db: Db, backup: Backup): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const table of [...TABLES].reverse()) await db.runAsync(`DELETE FROM ${table}`, []);
    for (const table of TABLES) {
      const known = (await db.getAllAsync<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`, [])).map(
        (c) => c.name,
      );
      for (const row of backup.tables[table] ?? []) {
        const columns = known.filter((c) => c in row);
        await db.runAsync(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
          columns.map((c) => row[c]),
        );
      }
    }
    // An older backup brings back what an update has repaired since.
    await db.runAsync(REPAIR_TIMED, []);
  });
}
