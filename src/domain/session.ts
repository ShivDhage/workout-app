import { activateAlternate, updateItem, addExercise, removeExercise } from './builder';
import { localDate } from './dates';
import { weightKg } from './records';
import type { Exercise, GroupKind, NewId, PlannedSet, SetType, WeightUnit, Workout, WorkoutExercise } from './types';

export type SessionSet = {
  id: string;
  setType: SetType;
  side: 'both' | 'left' | 'right';
  weight: number | null;
  unit: WeightUnit | null;
  reps: number | null;
  seconds: number | null;
  distanceM: number | null;
  rpe: number | null;
  completedAt: string | null;
};

export type GroupSnapshot = { key: string; kind: GroupKind; colourIndex: number };

export type SessionExercise = {
  id: string;
  exerciseId: string;
  name: string;
  group: GroupSnapshot;
  /** The planned item this came from, or null if added during the workout. */
  plan: WorkoutExercise | null;
  status: 'pending' | 'done' | 'skipped';
  swappedFromId: string | null;
  note: string;
  sets: SessionSet[];
};

export type Session = {
  id: string;
  workoutId: string | null;
  name: string;
  localDate: string;
  startedAt: string;
  endedAt: string | null;
  status: 'active' | 'finished' | 'discarded';
  note: string;
  restEndsAt: string | null;
  restSeconds: number | null;
  currentId: string | null;
  exercises: SessionExercise[];
};

export type Prefs = { unit: WeightUnit; restSeconds: number };

/** Unticked sets, taken from the same set number last time, else from the plan. */
export function prefill(
  exercise: Exercise,
  planned: PlannedSet[],
  last: SessionSet[],
  prefs: Prefs,
  newId: NewId,
): SessionSet[] {
  const unit = exercise.unitOverride ?? prefs.unit;
  return planned.map((plan, i) => {
    const before = last[i];
    const timed = exercise.metricType === 'duration';
    const weight = before?.weight ?? plan.weight ?? last[last.length - 1]?.weight ?? null;
    // "Max" and "no target" start blank, to be filled in with what was done.
    const open = !plan.repsMin && plan.repsMax == null;
    return {
      id: newId(),
      setType: plan.setType,
      side: 'both',
      weight: timed || exercise.metricType === 'reps' ? null : weight,
      unit:
        before?.weight != null
          ? before.unit
          : plan.weight != null
            ? plan.weightUnit
            : (last[last.length - 1]?.unit ?? unit),
      reps: timed ? null : (before?.reps ?? (open ? null : (plan.repsMin ?? 10))),
      seconds: timed ? (before?.seconds ?? plan.seconds ?? (open ? null : 30)) : null,
      distanceM: null,
      rpe: null,
      completedAt: null,
    };
  });
}

export function sessionExercise(
  exercise: Exercise,
  plan: WorkoutExercise | null,
  group: GroupSnapshot,
  sets: SessionSet[],
  newId: NewId,
): SessionExercise {
  return {
    id: newId(),
    exerciseId: exercise.id,
    name: exercise.name,
    group,
    plan,
    status: 'pending',
    swappedFromId: null,
    note: '',
    sets,
  };
}

export function buildSession(
  workout: Workout,
  exercises: Map<string, Exercise>,
  last: Map<string, SessionSet[]>,
  prefs: Prefs,
  newId: NewId,
  now: Date = new Date(),
): Session {
  const list = workout.groups.flatMap((group) =>
    group.exercises.flatMap((item) => {
      const exercise = exercises.get(item.exerciseId);
      if (!exercise) return [];
      const sets = prefill(exercise, item.sets, last.get(exercise.id) ?? [], prefs, newId);
      const snapshot = { key: group.id, kind: group.kind, colourIndex: group.colourIndex };
      return [sessionExercise(exercise, item, snapshot, sets, newId)];
    }),
  );
  return {
    id: newId(),
    workoutId: workout.id,
    name: workout.name,
    localDate: localDate(now),
    startedAt: now.toISOString(),
    endedAt: null,
    status: 'active',
    note: '',
    restEndsAt: null,
    restSeconds: null,
    currentId: list[0]?.id ?? null,
    exercises: list,
  };
}

export const doneSets = (e: SessionExercise) => e.sets.filter((s) => s.completedAt != null).length;
const hasWork = (e: SessionExercise) => e.status !== 'skipped' && e.sets.some((s) => s.completedAt == null);

/** Status follows the ticks unless the exercise was skipped. */
export function withStatus(e: SessionExercise): SessionExercise {
  if (e.status === 'skipped') return e;
  const status = e.sets.length > 0 && !hasWork(e) ? 'done' : 'pending';
  return status === e.status ? e : { ...e, status };
}

export function mapExercise(session: Session, id: string, change: (e: SessionExercise) => SessionExercise): Session {
  return { ...session, exercises: session.exercises.map((e) => (e.id === id ? withStatus(change(e)) : e)) };
}

/**
 * Ticks a set. In a superset the highlight moves to the next exercise in the group, and rest starts
 * only when the round is over.
 */
export function completeSet(
  session: Session,
  exerciseId: string,
  setId: string,
  defaultRest: number,
  now: Date = new Date(),
): Session {
  const next = mapExercise(session, exerciseId, (e) => ({
    ...e,
    status: e.status === 'skipped' ? 'pending' : e.status,
    sets: e.sets.map((s) => (s.id === setId ? { ...s, completedAt: now.toISOString() } : s)),
  }));
  const current = next.exercises.find((e) => e.id === exerciseId);
  if (!current) return session;
  const group = next.exercises.filter((e) => e.group.key === current.group.key);
  const at = group.findIndex((e) => e.id === exerciseId);
  const round = doneSets(current);
  const sameRound = group.slice(at + 1).find((e) => hasWork(e) && doneSets(e) < round);

  const inGroup = [...group.slice(at + 1), ...group.slice(0, at + 1)].find(hasWork);
  const index = next.exercises.findIndex((e) => e.id === exerciseId);
  const later = [...next.exercises.slice(index + 1), ...next.exercises.slice(0, index)].find(hasWork);
  const currentId = (sameRound ?? inGroup ?? later)?.id ?? null;

  const rest = group[group.length - 1].plan?.restSeconds ?? current.plan?.restSeconds ?? defaultRest;
  const resting = !sameRound && current.group.kind !== 'warmup' && rest > 0 && currentId !== null;
  return {
    ...next,
    currentId,
    restSeconds: resting ? rest : null,
    restEndsAt: resting ? new Date(now.getTime() + rest * 1000).toISOString() : null,
  };
}

/** Ticks or unticks every set of an exercise. Ticking the highlighted one moves the highlight on. */
export function toggleAll(session: Session, exerciseId: string, now: Date = new Date()): Session {
  const item = session.exercises.find((e) => e.id === exerciseId);
  if (!item) return session;
  const complete = item.sets.length > 0 && item.sets.every((s) => s.completedAt != null);
  const next = mapExercise(session, exerciseId, (e) => ({
    ...e,
    status: 'pending',
    sets: e.sets.map((s) => ({ ...s, completedAt: complete ? null : (s.completedAt ?? now.toISOString()) })),
  }));
  if (complete || session.currentId !== exerciseId) return next;
  const index = next.exercises.findIndex((e) => e.id === exerciseId);
  const later = [...next.exercises.slice(index + 1), ...next.exercises.slice(0, index)].find(hasWork);
  return { ...next, currentId: later?.id ?? null };
}

export function adjustRest(session: Session, seconds: number, now: Date = new Date()): Session {
  if (!session.restEndsAt) return session;
  const end = Math.max(now.getTime(), new Date(session.restEndsAt).getTime() + seconds * 1000);
  return {
    ...session,
    restEndsAt: new Date(end).toISOString(),
    restSeconds: Math.max(0, (session.restSeconds ?? 0) + seconds),
  };
}

export const restLeft = (session: Session, now: number) =>
  session.restEndsAt ? Math.max(0, Math.ceil((new Date(session.restEndsAt).getTime() - now) / 1000)) : 0;

export function summary(session: Session) {
  let sets = 0;
  let volumeKg = 0;
  let done = 0;
  for (const e of session.exercises) {
    const ticked = e.sets.filter((s) => s.completedAt != null);
    if (ticked.length > 0) done += 1;
    for (const s of ticked) {
      if (s.setType !== 'working') continue;
      sets += 1;
      volumeKg += weightKg(s) * (s.reps ?? 0) * (e.plan?.eachSide && s.side === 'both' ? 2 : 1);
    }
  }
  const end = session.endedAt ? new Date(session.endedAt).getTime() : Date.now();
  return {
    exercisesDone: done,
    exercisesTotal: session.exercises.length,
    skipped: session.exercises.filter((e) => e.status === 'skipped').length,
    sets,
    volumeKg,
    seconds: Math.max(0, Math.round((end - new Date(session.startedAt).getTime()) / 1000)),
  };
}

/** The saved workout with this session's sets, added, swapped and removed exercises. */
export function updatedWorkout(
  workout: Workout,
  session: Session,
  exercises: Map<string, Exercise>,
  newId: NewId,
): Workout {
  let next = workout;
  const items = workout.groups.flatMap((g) => g.exercises);
  const inSession = new Set(session.exercises.map((e) => e.plan?.id));
  for (const item of items) if (!inSession.has(item.id)) next = removeExercise(next, item.id);

  for (const done of session.exercises) {
    const ticked = done.sets.filter((s) => s.completedAt != null);
    if (done.status === 'skipped' || ticked.length === 0) continue;
    const exercise = exercises.get(done.exerciseId);
    if (!exercise) continue;
    const planned = ticked.map((s, i): PlannedSet => {
      const old = done.plan?.sets[i];
      const inRange =
        // An open top ("5+") takes any number from the bottom up.
        old?.repsMin != null && s.reps != null && s.reps >= old.repsMin && s.reps <= (old.repsMax ?? Infinity);
      return {
        id: old?.id ?? newId(),
        setType: s.setType,
        repsMin: inRange ? old!.repsMin : s.reps,
        repsMax: inRange ? old!.repsMax : s.reps,
        weight: s.weight,
        weightUnit: s.weight == null ? null : s.unit,
        seconds: s.seconds,
      };
    });
    if (done.plan) {
      // Switching to a saved alternate keeps the original as an alternate rather than losing it.
      const item = next.groups.flatMap((g) => g.exercises).find((e) => e.id === done.plan!.id);
      const at = item?.alternates?.findIndex((a) => a.exerciseId === done.exerciseId) ?? -1;
      const swapped =
        item && at >= 0 && item.exerciseId !== done.exerciseId ? activateAlternate(item, at, newId) : null;
      next = updateItem(next, done.plan.id, {
        ...(swapped
          ? { alternates: swapped.alternates, eachSide: swapped.eachSide, modifiers: swapped.modifiers }
          : {}),
        exerciseId: done.exerciseId,
        sets: planned,
      });
    } else {
      next = addExercise(next, exercise, newId, done.group.kind === 'warmup');
      const added = next.groups
        .flatMap((g) => g.exercises)
        .find((e) => !items.some((i) => i.id === e.id) && e.exerciseId === exercise.id);
      if (added) next = updateItem(next, added.id, { sets: planned });
    }
  }
  return next;
}

/** Compares what matters for "update this workout", ignoring set ids. */
export function workoutDiffers(a: Workout, b: Workout): boolean {
  const shape = (w: Workout) =>
    JSON.stringify(
      w.groups.map((g) =>
        g.exercises.map((e) => [
          e.exerciseId,
          e.sets.map((s) => [s.setType, s.repsMin, s.repsMax, s.weight, s.seconds]),
        ]),
      ),
    );
  return shape(a) !== shape(b);
}
