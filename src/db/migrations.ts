import type { Db } from './types';

const STAMPS = `created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT`;

/** Append only. Index + 1 is the PRAGMA user_version after running it. */
/** History import used to make every new exercise a timed one, which hid its weights. */
export const REPAIR_TIMED = `UPDATE exercises SET metric_type = 'weight_reps', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
   WHERE is_custom = 1 AND metric_type = 'duration' AND id IN (
     SELECT e.exercise_id FROM session_exercises e JOIN session_sets s ON s.session_exercise_id = e.id
     WHERE s.completed_at IS NOT NULL AND s.weight_value IS NOT NULL AND s.reps IS NOT NULL);`;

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
  `CREATE TABLE sessions (
     id TEXT PRIMARY KEY, workout_id TEXT, workout_name_snapshot TEXT NOT NULL, local_date TEXT NOT NULL,
     started_at TEXT NOT NULL, ended_at TEXT, status TEXT NOT NULL, note TEXT NOT NULL, rest_ends_at TEXT,
     rest_seconds INTEGER, current_exercise_id TEXT, ${STAMPS});
   CREATE TABLE session_exercises (
     id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id), exercise_id TEXT NOT NULL REFERENCES exercises(id),
     name_snapshot TEXT NOT NULL, group_snapshot TEXT NOT NULL, plan_snapshot TEXT, status TEXT NOT NULL,
     swapped_from_exercise_id TEXT, note TEXT NOT NULL, sort_order INTEGER NOT NULL, ${STAMPS});
   CREATE INDEX session_exercises_session ON session_exercises(session_id);
   CREATE INDEX session_exercises_exercise ON session_exercises(exercise_id);
   CREATE TABLE session_sets (
     id TEXT PRIMARY KEY, session_exercise_id TEXT NOT NULL REFERENCES session_exercises(id), set_type TEXT NOT NULL,
     side TEXT NOT NULL, weight_value REAL, weight_unit TEXT, weight_kg REAL, reps INTEGER, seconds INTEGER,
     distance_m REAL, rpe REAL, completed_at TEXT, sort_order INTEGER NOT NULL, ${STAMPS});
   CREATE INDEX session_sets_exercise ON session_sets(session_exercise_id);`,
  `CREATE TABLE schedule_rules (
     id TEXT PRIMARY KEY, weekday INTEGER NOT NULL, workout_id TEXT NOT NULL, sort_order INTEGER NOT NULL,
     starts_on TEXT NOT NULL, ends_on TEXT, ${STAMPS});
   CREATE TABLE schedule_overrides (
     id TEXT PRIMARY KEY, date TEXT NOT NULL, workout_id TEXT NOT NULL, action TEXT NOT NULL, moved_to TEXT, ${STAMPS});`,
  // Alternating A and B weeks. NULL keeps a rule repeating every week.
  `ALTER TABLE schedule_rules ADD COLUMN week TEXT;
   ALTER TABLE schedule_rules ADD COLUMN anchor TEXT;`,
  // Stand-in exercises for a planned one, as JSON.
  `ALTER TABLE workout_exercises ADD COLUMN alternates TEXT;`,
  // Advanced logging: effort and percentage targets, tempo, sides, training max and body weight in volume.
  `ALTER TABLE planned_sets ADD COLUMN target_rpe REAL;
   ALTER TABLE planned_sets ADD COLUMN target_percent REAL;
   ALTER TABLE workout_exercises ADD COLUMN tempo TEXT;
   ALTER TABLE workout_exercises ADD COLUMN split_sides INTEGER;
   ALTER TABLE exercises ADD COLUMN training_max REAL;
   ALTER TABLE exercises ADD COLUMN training_max_unit TEXT;
   ALTER TABLE session_exercises ADD COLUMN body_kg REAL;`,
  // The diary: body, photos, readiness, challenges, food, drink, cardio and programs.
  `CREATE TABLE body_metrics (
     id TEXT PRIMARY KEY, local_date TEXT NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL, unit TEXT NOT NULL,
     base REAL NOT NULL, source TEXT, ${STAMPS});
   CREATE INDEX body_metrics_date ON body_metrics(local_date);
   CREATE TABLE progress_photos (
     id TEXT PRIMARY KEY, local_date TEXT NOT NULL, pose TEXT NOT NULL, file TEXT NOT NULL, ${STAMPS});
   CREATE TABLE readiness (
     id TEXT PRIMARY KEY, local_date TEXT NOT NULL, sleep INTEGER NOT NULL, soreness INTEGER NOT NULL,
     energy INTEGER NOT NULL, stress INTEGER NOT NULL, resting_hr INTEGER, ${STAMPS});
   CREATE TABLE challenges (
     id TEXT PRIMARY KEY, kind TEXT NOT NULL, target REAL NOT NULL, starts_on TEXT NOT NULL, ends_on TEXT NOT NULL,
     ${STAMPS});
   CREATE TABLE foods (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, brand TEXT NOT NULL, barcode TEXT, serving TEXT NOT NULL, grams REAL,
     parts TEXT, kcal REAL NOT NULL, protein REAL NOT NULL, carbs REAL NOT NULL, fat REAL NOT NULL, ${STAMPS});
   CREATE TABLE meals (
     id TEXT PRIMARY KEY, local_date TEXT NOT NULL, slot TEXT NOT NULL, name TEXT NOT NULL, portion TEXT NOT NULL,
     food_id TEXT, photo TEXT, kcal REAL NOT NULL, protein REAL NOT NULL, carbs REAL NOT NULL, fat REAL NOT NULL,
     ${STAMPS});
   CREATE INDEX meals_date ON meals(local_date);
   CREATE TABLE intakes (
     id TEXT PRIMARY KEY, local_date TEXT NOT NULL, kind TEXT NOT NULL, amount REAL NOT NULL, ${STAMPS});
   CREATE INDEX intakes_date ON intakes(local_date);
   CREATE TABLE activities (
     id TEXT PRIMARY KEY, kind TEXT NOT NULL, local_date TEXT NOT NULL, started_at TEXT NOT NULL,
     seconds INTEGER NOT NULL, distance_m REAL, climb_m REAL, calories REAL, average_hr INTEGER, details TEXT,
     route TEXT, note TEXT NOT NULL, ${STAMPS});
   CREATE TABLE program_runs (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, starts_on TEXT NOT NULL, weeks TEXT NOT NULL, ended_on TEXT, ${STAMPS});`,
  // Pulse during a workout, as JSON.
  `ALTER TABLE sessions ADD COLUMN heart TEXT;`,
  REPAIR_TIMED,
];

/** The data was last used by a later version of the app, whose tables this one does not know. */
export class NewerDatabaseError extends Error {
  constructor() {
    super('This data is from a newer version of the app.');
  }
}

export async function migrate(db: Db, migrations: string[] = MIGRATIONS): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  if ((row?.user_version ?? 0) > migrations.length) throw new NewerDatabaseError();
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  for (let version = row?.user_version ?? 0; version < migrations.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
