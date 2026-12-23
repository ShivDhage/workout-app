import type { Workout, WorkoutExercise, WorkoutGroup } from '@/domain/types';

import { nowIso, type Db, type SqlValue } from './types';

type W = {
  id: string;
  name: string;
  focus: string;
  estimated_minutes: number | null;
  sort_order: number;
  archived_at: string | null;
};
type G = { id: string; workout_id: string; kind: WorkoutGroup['kind']; colour_index: number };
type I = {
  id: string;
  group_id: string;
  exercise_id: string;
  modifiers: string;
  each_side: number;
  rest_seconds: number | null;
  note: string;
};
type S = {
  id: string;
  workout_exercise_id: string;
  set_type: 'warmup' | 'working';
  target_reps_min: number | null;
  target_reps_max: number | null;
  target_weight: number | null;
  target_weight_unit: 'lb' | 'kg' | null;
  target_seconds: number | null;
};

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(key(row));
    if (list) list.push(row);
    else map.set(key(row), [row]);
  }
  return map;
}

export async function listWorkouts(db: Db): Promise<Workout[]> {
  const live = 'WHERE deleted_at IS NULL ORDER BY sort_order';
  const workouts = await db.getAllAsync<W>(`SELECT * FROM workouts ${live}, created_at`, []);
  const groups = groupBy(await db.getAllAsync<G>(`SELECT * FROM workout_groups ${live}`, []), (g) => g.workout_id);
  const items = groupBy(await db.getAllAsync<I>(`SELECT * FROM workout_exercises ${live}`, []), (i) => i.group_id);
  const sets = groupBy(await db.getAllAsync<S>(`SELECT * FROM planned_sets ${live}`, []), (s) => s.workout_exercise_id);
  return workouts.map((w) => ({
    id: w.id,
    name: w.name,
    focus: w.focus,
    estimatedMinutes: w.estimated_minutes,
    sortOrder: w.sort_order,
    archivedAt: w.archived_at,
    groups: (groups.get(w.id) ?? []).map((g) => ({
      id: g.id,
      kind: g.kind,
      colourIndex: g.colour_index,
      exercises: (items.get(g.id) ?? []).map((i): WorkoutExercise => ({
        id: i.id,
        exerciseId: i.exercise_id,
        modifiers: JSON.parse(i.modifiers),
        eachSide: i.each_side === 1,
        restSeconds: i.rest_seconds,
        note: i.note,
        sets: (sets.get(i.id) ?? []).map((s) => ({
          id: s.id,
          setType: s.set_type,
          repsMin: s.target_reps_min,
          repsMax: s.target_reps_max,
          weight: s.target_weight,
          weightUnit: s.target_weight_unit,
          seconds: s.target_seconds,
        })),
      })),
    })),
  }));
}

/** Writes rows that are new or different, and revives any that had been soft deleted. */
async function upsert(db: Db, table: string, values: Record<string, SqlValue>, now: string) {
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

/** Soft deletes the children of a parent that are no longer in the workout. */
async function prune(db: Db, table: string, where: string, parent: string, keep: string[], now: string) {
  await db.runAsync(
    `UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE deleted_at IS NULL AND ${where}
     AND id NOT IN (${keep.map(() => '?').join(', ')})`,
    [now, now, parent, ...keep],
  );
}

/** Saves the whole workout in one transaction. Saving an earlier copy is how undo works. */
export async function saveWorkout(db: Db, workout: Workout): Promise<void> {
  const now = nowIso();
  const items = workout.groups.flatMap((g) => g.exercises);
  const itemsOfWorkout = `group_id IN (SELECT id FROM workout_groups WHERE workout_id = ?)`;
  await db.withTransactionAsync(async () => {
    await upsert(
      db,
      'workouts',
      {
        id: workout.id,
        name: workout.name,
        focus: workout.focus,
        estimated_minutes: workout.estimatedMinutes,
        sort_order: workout.sortOrder,
        archived_at: workout.archivedAt,
      },
      now,
    );
    for (const [gi, group] of workout.groups.entries()) {
      await upsert(
        db,
        'workout_groups',
        {
          id: group.id,
          workout_id: workout.id,
          kind: group.kind,
          colour_index: group.colourIndex,
          sort_order: gi,
        },
        now,
      );
      for (const [ei, item] of group.exercises.entries()) {
        await upsert(
          db,
          'workout_exercises',
          {
            id: item.id,
            group_id: group.id,
            exercise_id: item.exerciseId,
            modifiers: JSON.stringify(item.modifiers),
            each_side: item.eachSide ? 1 : 0,
            rest_seconds: item.restSeconds,
            note: item.note,
            sort_order: ei,
          },
          now,
        );
        for (const [si, set] of item.sets.entries()) {
          await upsert(
            db,
            'planned_sets',
            {
              id: set.id,
              workout_exercise_id: item.id,
              set_type: set.setType,
              target_reps_min: set.repsMin,
              target_reps_max: set.repsMax,
              target_weight: set.weight,
              target_weight_unit: set.weightUnit,
              target_seconds: set.seconds,
              sort_order: si,
            },
            now,
          );
        }
      }
    }
    // Deepest first, while the parents still point at this workout.
    await prune(
      db,
      'planned_sets',
      `workout_exercise_id IN (SELECT id FROM workout_exercises WHERE ${itemsOfWorkout})`,
      workout.id,
      items.flatMap((i) => i.sets.map((s) => s.id)),
      now,
    );
    await prune(
      db,
      'workout_exercises',
      itemsOfWorkout,
      workout.id,
      items.map((i) => i.id),
      now,
    );
    await prune(
      db,
      'workout_groups',
      'workout_id = ?',
      workout.id,
      workout.groups.map((g) => g.id),
      now,
    );
  });
}

export async function setWorkoutDeleted(db: Db, id: string, deleted: boolean): Promise<void> {
  const now = nowIso();
  await db.runAsync('UPDATE workouts SET deleted_at = ?, updated_at = ? WHERE id = ?', [deleted ? now : null, now, id]);
}
