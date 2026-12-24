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

type Row = Record<string, SqlValue>;
export type Backup = { app: 'workout-app'; schema: number; exportedAt: string; tables: Record<string, Row[]> };

export async function exportBackup(db: Db): Promise<Backup> {
  const tables: Record<string, Row[]> = {};
  for (const table of TABLES) tables[table] = await db.getAllAsync<Row>(`SELECT * FROM ${table}`, []);
  return { app: 'workout-app', schema: MIGRATIONS.length, exportedAt: nowIso(), tables };
}

export function parseBackup(text: string): Backup {
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a backup: it is not valid JSON.');
  }
  if (data?.app !== 'workout-app' || typeof data.tables !== 'object')
    throw new Error('This file is not a Workout backup.');
  if (data.schema > MIGRATIONS.length)
    throw new Error('This backup is from a newer version of the app. Update the app first.');
  for (const rows of Object.values(data.tables)) {
    if (!Array.isArray(rows)) throw new Error('This backup is damaged.');
  }
  return data;
}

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
