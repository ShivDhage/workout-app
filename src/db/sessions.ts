import type { Heart } from '@/domain/heart';
import { oneRepMax, weightKg } from '@/domain/records';
import type { Last, Session, SessionExercise, SessionSet } from '@/domain/session';
import type { Workout } from '@/domain/types';

import { nowIso, type Db, type SqlValue } from './types';
import { groupBy, prune, upsert } from './upsert';

type SessionRow = {
  id: string;
  workout_id: string | null;
  workout_name_snapshot: string;
  local_date: string;
  started_at: string;
  ended_at: string | null;
  status: Session['status'];
  note: string;
  rest_ends_at: string | null;
  rest_seconds: number | null;
  current_exercise_id: string | null;
  heart: string | null;
};
type ExerciseRow = {
  id: string;
  session_id: string;
  exercise_id: string;
  name_snapshot: string;
  group_snapshot: string;
  plan_snapshot: string | null;
  status: SessionExercise['status'];
  swapped_from_exercise_id: string | null;
  note: string;
  body_kg: number | null;
};
type SetRow = {
  id: string;
  session_exercise_id: string;
  set_type: SessionSet['setType'];
  side: SessionSet['side'];
  weight_value: number | null;
  weight_unit: SessionSet['unit'];
  reps: number | null;
  seconds: number | null;
  distance_m: number | null;
  rpe: number | null;
  completed_at: string | null;
};

const toSet = (s: SetRow): SessionSet => ({
  id: s.id,
  setType: s.set_type,
  side: s.side,
  weight: s.weight_value,
  unit: s.weight_unit,
  reps: s.reps,
  seconds: s.seconds,
  distanceM: s.distance_m,
  rpe: s.rpe,
  completedAt: s.completed_at,
});

async function load(db: Db, where: string, params: SqlValue[]): Promise<Session[]> {
  const sessions = await db.getAllAsync<SessionRow>(
    `SELECT * FROM sessions WHERE deleted_at IS NULL AND ${where} ORDER BY local_date DESC, started_at DESC`,
    params,
  );
  if (sessions.length === 0) return [];
  const inScope = `SELECT id FROM sessions WHERE deleted_at IS NULL AND ${where}`;
  const exercises = groupBy(
    await db.getAllAsync<ExerciseRow>(
      `SELECT * FROM session_exercises WHERE deleted_at IS NULL AND session_id IN (${inScope}) ORDER BY sort_order`,
      params,
    ),
    (e) => e.session_id,
  );
  const sets = groupBy(
    await db.getAllAsync<SetRow>(
      `SELECT * FROM session_sets WHERE deleted_at IS NULL AND session_exercise_id IN
     (SELECT id FROM session_exercises WHERE session_id IN (${inScope})) ORDER BY sort_order`,
      params,
    ),
    (s) => s.session_exercise_id,
  );
  return sessions.map((s) => ({
    id: s.id,
    workoutId: s.workout_id,
    name: s.workout_name_snapshot,
    localDate: s.local_date,
    startedAt: s.started_at,
    endedAt: s.ended_at,
    status: s.status,
    note: s.note,
    restEndsAt: s.rest_ends_at,
    restSeconds: s.rest_seconds,
    currentId: s.current_exercise_id,
    ...(s.heart && { heart: JSON.parse(s.heart) as Heart }),
    exercises: (exercises.get(s.id) ?? []).map((e) => ({
      id: e.id,
      exerciseId: e.exercise_id,
      name: e.name_snapshot,
      group: JSON.parse(e.group_snapshot),
      plan: e.plan_snapshot ? JSON.parse(e.plan_snapshot) : null,
      status: e.status,
      swappedFromId: e.swapped_from_exercise_id,
      note: e.note,
      bodyKg: e.body_kg,
      sets: (sets.get(e.id) ?? []).map(toSet),
    })),
  }));
}

export const listSessions = (db: Db) => load(db, `status = 'finished'`, []);
export const getSession = async (db: Db, id: string) => (await load(db, 'id = ?', [id]))[0] ?? null;
export const getActiveSession = async (db: Db) => (await load(db, `status = 'active'`, []))[0] ?? null;

/** Kept apart from saveSession, because readings arrive while sets are being saved. */
export async function saveHeart(db: Db, id: string, heart: Heart): Promise<void> {
  await db.runAsync('UPDATE sessions SET heart = ?, updated_at = ? WHERE id = ?', [
    JSON.stringify(heart),
    nowIso(),
    id,
  ]);
}

/** With `before`, the copy the change was made from, only what changed is written: a tap is one or two rows. */
export async function saveSession(db: Db, session: Session, before?: Session): Promise<void> {
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    await upsert(
      db,
      'sessions',
      {
        id: session.id,
        workout_id: session.workoutId,
        workout_name_snapshot: session.name,
        local_date: session.localDate,
        started_at: session.startedAt,
        ended_at: session.endedAt,
        status: session.status,
        note: session.note,
        rest_ends_at: session.restEndsAt,
        rest_seconds: session.restSeconds,
        current_exercise_id: session.currentId,
      },
      now,
    );
    for (const [i, e] of session.exercises.entries()) {
      const old = before?.exercises[i];
      if (old === e) continue;
      await upsert(
        db,
        'session_exercises',
        {
          id: e.id,
          session_id: session.id,
          exercise_id: e.exerciseId,
          name_snapshot: e.name,
          group_snapshot: JSON.stringify(e.group),
          plan_snapshot: e.plan ? JSON.stringify(e.plan) : null,
          status: e.status,
          swapped_from_exercise_id: e.swappedFromId,
          note: e.note,
          body_kg: e.bodyKg ?? null,
          sort_order: i,
        },
        now,
      );
      for (const [j, s] of e.sets.entries()) {
        if (old?.id === e.id && old.sets[j] === s) continue;
        await upsert(
          db,
          'session_sets',
          {
            id: s.id,
            session_exercise_id: e.id,
            set_type: s.setType,
            side: s.side,
            weight_value: s.weight,
            weight_unit: s.unit,
            weight_kg: s.weight == null ? null : weightKg(s),
            reps: s.reps,
            seconds: s.seconds,
            distance_m: s.distanceM,
            rpe: s.rpe,
            completed_at: s.completedAt,
            sort_order: j,
          },
          now,
        );
      }
    }
    const items = session.exercises.map((e) => e.id);
    const sets = session.exercises.flatMap((e) => e.sets.map((s) => s.id));
    const kept = new Set([...items, ...sets]);
    const removed = !before || before.exercises.some((e) => !kept.has(e.id) || e.sets.some((s) => !kept.has(s.id)));
    if (!removed) return;
    const inSession = 'session_exercise_id IN (SELECT id FROM session_exercises WHERE session_id = ?)';
    await prune(db, 'session_sets', inSession, session.id, sets, now);
    await prune(db, 'session_exercises', 'session_id = ?', session.id, items, now);
  });
}

export async function setSessionDeleted(db: Db, id: string, deleted: boolean): Promise<void> {
  const now = nowIso();
  await db.runAsync('UPDATE sessions SET deleted_at = ?, updated_at = ? WHERE id = ?', [deleted ? now : null, now, id]);
}

/** The days with a finished workout. */
export async function trainedDates(db: Db): Promise<string[]> {
  const rows = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM sessions WHERE deleted_at IS NULL AND status = 'finished' ORDER BY local_date`,
    [],
  );
  return rows.map((r) => r.local_date);
}

/** One place in a workout. The same lift can hold two of them, each with its own history. */
export type Slot = { key: string; exerciseId: string; workoutId: string | null; planId: string | null };

export const slotsOf = (workout: Workout): Slot[] =>
  workout.groups.flatMap((g) =>
    g.exercises.map((e) => ({ key: e.id, exerciseId: e.exerciseId, workoutId: workout.id, planId: e.id })),
  );

/**
 * For each place, the ticked sets from the last finished workout: this place in this workout first, then anywhere in
 * this workout, then any other workout with the exercise.
 */
export async function lastSets(db: Db, slots: Slot[]): Promise<Map<string, Last>> {
  const out = new Map<string, Last>();
  for (const slot of slots) {
    const found = await db.getFirstAsync<{ id: string; same: number }>(
      `SELECT e.id, w.workout_id IS NOT NULL AND w.workout_id IS ? AS same
       FROM session_exercises e JOIN sessions w ON w.id = e.session_id
       WHERE e.exercise_id = ? AND e.deleted_at IS NULL AND w.deleted_at IS NULL AND w.status = 'finished'
         AND EXISTS (SELECT 1 FROM session_sets x WHERE x.session_exercise_id = e.id AND x.completed_at IS NOT NULL AND x.deleted_at IS NULL)
       ORDER BY same DESC, same AND json_extract(e.plan_snapshot, '$.id') IS ? DESC,
         w.local_date DESC, w.started_at DESC, e.sort_order LIMIT 1`,
      [slot.workoutId, slot.exerciseId, slot.planId],
    );
    if (!found) continue;
    const rows = await db.getAllAsync<SetRow>(
      `SELECT * FROM session_sets WHERE deleted_at IS NULL AND completed_at IS NOT NULL AND session_exercise_id = ?
       ORDER BY sort_order`,
      [found.id],
    );
    out.set(slot.key, { sets: rows.map(toSet), same: found.same === 1 });
  }
  return out;
}

/** The best estimated one-rep max in kg from every finished workout. */
export async function bestOneRepMax(db: Db, exerciseId: string): Promise<number | null> {
  const rows = await db.getAllAsync<{ weight_kg: number; reps: number }>(
    `SELECT s.weight_kg, s.reps FROM session_sets s JOIN session_exercises e ON e.id = s.session_exercise_id
     JOIN sessions w ON w.id = e.session_id
     WHERE e.exercise_id = ? AND w.status = 'finished' AND s.set_type != 'warmup' AND s.completed_at IS NOT NULL
       AND s.weight_kg > 0 AND s.reps BETWEEN 1 AND 12
       AND s.deleted_at IS NULL AND e.deleted_at IS NULL AND w.deleted_at IS NULL`,
    [exerciseId],
  );
  const best = Math.max(0, ...rows.map((r) => oneRepMax(r.weight_kg, r.reps) ?? 0));
  return best || null;
}
