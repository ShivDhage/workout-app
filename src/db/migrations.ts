import type { Db } from './types';

const STAMPS = `created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT`;

/** Append only. Index + 1 is the PRAGMA user_version after running it. */
export const MIGRATIONS: string[] = [
  `CREATE TABLE exercises (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, aliases TEXT NOT NULL, primary_muscles TEXT NOT NULL,
     secondary_muscles TEXT NOT NULL, equipment TEXT NOT NULL, mechanic TEXT, movement_pattern TEXT NOT NULL,
     metric_type TEXT NOT NULL, cues TEXT, instructions TEXT NOT NULL, pinned_note TEXT NOT NULL,
     default_rest_seconds INTEGER, weight_step REAL, unit_override TEXT, track_records INTEGER NOT NULL,
     is_custom INTEGER NOT NULL, source_id TEXT, edited_at TEXT, ${STAMPS});
   CREATE TABLE exercise_media (
     id TEXT PRIMARY KEY, exercise_id TEXT NOT NULL REFERENCES exercises(id), kind TEXT NOT NULL, uri TEXT NOT NULL,
     start_seconds INTEGER, end_seconds INTEGER, sort_order INTEGER NOT NULL, ${STAMPS});
   CREATE INDEX exercise_media_exercise ON exercise_media(exercise_id);
   CREATE TABLE workouts (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, focus TEXT NOT NULL, estimated_minutes INTEGER,
     sort_order INTEGER NOT NULL, archived_at TEXT, ${STAMPS});
   CREATE TABLE workout_groups (
     id TEXT PRIMARY KEY, workout_id TEXT NOT NULL REFERENCES workouts(id), kind TEXT NOT NULL,
     colour_index INTEGER NOT NULL, sort_order INTEGER NOT NULL, ${STAMPS});
   CREATE INDEX workout_groups_workout ON workout_groups(workout_id);
   CREATE TABLE workout_exercises (
     id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES workout_groups(id),
     exercise_id TEXT NOT NULL REFERENCES exercises(id), modifiers TEXT NOT NULL, each_side INTEGER NOT NULL,
     rest_seconds INTEGER, note TEXT NOT NULL, sort_order INTEGER NOT NULL, ${STAMPS});
   CREATE INDEX workout_exercises_group ON workout_exercises(group_id);
   CREATE TABLE planned_sets (
     id TEXT PRIMARY KEY, workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id), set_type TEXT NOT NULL,
     target_reps_min INTEGER, target_reps_max INTEGER, target_weight REAL, target_weight_unit TEXT,
     target_seconds INTEGER, sort_order INTEGER NOT NULL, ${STAMPS});
   CREATE INDEX planned_sets_item ON planned_sets(workout_exercise_id);
   CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, id TEXT NOT NULL, ${STAMPS});`,
];

export async function migrate(db: Db, migrations: string[] = MIGRATIONS): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  for (let version = row?.user_version ?? 0; version < migrations.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
