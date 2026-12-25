import type { Heart } from './heart';
import { activateAlternate, addExercise, newSet, removeExercise, updateItem } from './builder';
import { localDate } from './dates';
import { weightKg } from './records';
import { defaultStep, fromKg } from './units';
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
  /** Body weight that day, for moves that lift it. Null leaves it out of volume. */
  bodyKg?: number | null;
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
  /** Pulse from a strap or Apple Health. Saved with saveHeart, not with the session. */
  heart?: Heart | null;
  exercises: SessionExercise[];
};

export type Prefs = {
  unit: WeightUnit;
  restSeconds: number;
  /** Counted in volume for pull-ups and dips. */
  bodyKg?: number | null;
  /** One-rep max or training max in kg by exercise, for sets planned as a percentage. */
  maxKg?: Map<string, number>;
};

/** What was done last time. `same` means in this spot of this workout, not in another one. */
export type Last = { sets: SessionSet[]; same: boolean };

/** Rounds to what the plates allow. */
export const roundTo = (value: number, step: number) => Math.round(Math.round(value / step) * step * 100) / 100;

export const NEVER: Last = { sets: [], same: false };

export const blankSet = (id: string): SessionSet => ({
  id,
  setType: 'working',
  side: 'both',
  weight: null,
  unit: null,
  reps: null,
  seconds: null,
  distanceM: null,
  rpe: null,
  completedAt: null,
});

/** Each set becomes a left and a right one. */
export const splitSides = (sets: SessionSet[], newId: NewId): SessionSet[] =>
  sets.flatMap((s) =>
    s.setType === 'warmup'
      ? [s]
      : [
          { ...s, side: 'left' as const },
          { ...s, id: newId(), side: 'right' as const },
        ],
  );

type Placed = Pick<SessionSet, 'setType'> & Partial<Pick<SessionSet, 'side'>>;
const sameRow = (a: Placed, b: Placed) =>
  (a.setType === 'warmup') === (b.setType === 'warmup') && (a.side === 'right') === (b.side === 'right');

/** 1 for the first working set, whatever warm-ups come before it. Left and right share a number. */
export const setNumber = (sets: Placed[], index: number) =>
  sets.slice(0, index + 1).filter((s) => sameRow(s, sets[index])).length;

/** The same set last time: second working set to second working set, warm-up to warm-up. */
export function matchingSet<T extends Placed>(sets: Placed[], index: number, last: T[]): T | undefined {
  return last.filter((s) => sameRow(s, sets[index]))[setNumber(sets, index) - 1];
}

const fits = (plan: PlannedSet, set: SessionSet) =>
  set.reps == null ||
  (!plan.repsMin && plan.repsMax == null) ||
  (set.reps >= (plan.repsMin ?? 1) && set.reps <= (plan.repsMax ?? Infinity));

/**
 * Unticked sets, taken from the same set number last time, else from the plan. Numbers from another workout count
 * only where they fit this plan: five heavy reps say little about a set of twelve.
 */
export function prefill(
  exercise: Exercise,
  planned: PlannedSet[],
  { sets: last, same }: Last,
  prefs: Prefs,
  newId: NewId,
): SessionSet[] {
  const unit = exercise.unitOverride ?? prefs.unit;
  const max = prefs.maxKg?.get(exercise.id);
  const latest = last.filter((s) => s.setType !== 'warmup').at(-1) ?? last.at(-1);
  return planned.map((plan, i) => {
    const match = matchingSet(planned, i, last);
    const before = match && (same || fits(plan, match)) ? match : undefined;
    const nearby = latest && (same || fits(plan, latest)) ? latest : undefined;
    const timed = exercise.metricType === 'duration';
    const weight = before?.weight ?? plan.weight ?? (plan.setType === 'warmup' ? null : nearby?.weight) ?? null;
    // "Max" and "no target" start blank, to be filled in with what was done.
    const open = !plan.repsMin && plan.repsMax == null;
    if (plan.percent && max && !timed) {
      const target = fromKg((max * plan.percent) / 100, unit);
      return {
        ...blankSet(newId()),
        setType: plan.setType,
        weight: roundTo(target, exercise.weightStep ?? defaultStep(unit)),
        unit,
        reps: open ? null : (plan.repsMin ?? 10),
      };
    }
    return {
      id: newId(),
      setType: plan.setType,
      side: 'both',
      weight: timed || exercise.metricType === 'reps' ? null : weight,
      unit: before?.weight != null ? before.unit : plan.weight != null ? plan.weightUnit : (nearby?.unit ?? unit),
      reps: timed ? null : (before?.reps ?? (open ? null : (plan.repsMin ?? 10))),
      seconds: timed
        ? ((same ? before?.seconds : null) ?? plan.seconds ?? before?.seconds ?? (open ? null : 30))
        : null,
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
  bodyKg: number | null = null,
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
    bodyKg: exercise.metricType === 'bodyweight_load' ? bodyKg : null,
    sets,
  };
}

export function buildSession(
  workout: Workout,
  exercises: Map<string, Exercise>,
  /** By the id of the planned exercise. */
  last: Map<string, Last>,
  prefs: Prefs,
  newId: NewId,
  now: Date = new Date(),
): Session {
  const list = workout.groups.flatMap((group) =>
    group.exercises.flatMap((item) => {
      const exercise = exercises.get(item.exerciseId);
      if (!exercise) return [];
      const before = last.get(item.id) ?? NEVER;
      const sided = before.sets.some((s) => s.side !== 'both');
      const filled = prefill(
        exercise,
        item.sets,
        sided ? { ...before, sets: before.sets.filter((s) => s.side !== 'right') } : before,
        prefs,
        newId,
      );
      const sets = item.splitSides ? splitSides(filled, newId) : filled;
      const snapshot = { key: group.id, kind: group.kind, colourIndex: group.colourIndex };
      return [sessionExercise(exercise, item, snapshot, sets, newId, prefs.bodyKg)];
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

  const rest = restAfter(
    current.sets[current.sets.findIndex((s) => s.id === setId) + 1],
    group[group.length - 1].plan?.restSeconds ?? current.plan?.restSeconds ?? defaultRest,
  );
  const resting = !sameRound && current.group.kind !== 'warmup' && rest > 0 && currentId !== null;
  return {
    ...next,
    currentId,
    restSeconds: resting ? rest : null,
    restEndsAt: resting ? new Date(now.getTime() + rest * 1000).toISOString() : null,
  };
}

/** A drop set or the other side follows straight away. Rest-pause, myo-reps and clusters take a short breath. */
export function restAfter(next: SessionSet | undefined, normal: number): number {
  if (!next || next.completedAt) return normal;
  if (next.setType === 'drop' || next.side === 'right') return 0;
  if (next.setType === 'rest_pause' || next.setType === 'myo' || next.setType === 'cluster')
    return Math.min(20, normal);
  return normal;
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

export function summary(session: Session, now: number = Date.now()) {
  let sets = 0;
  let volumeKg = 0;
  let done = 0;
  for (const e of session.exercises) {
    const ticked = e.sets.filter((s) => s.completedAt != null);
    if (ticked.length > 0) done += 1;
    for (const s of ticked) {
      if (s.setType === 'warmup') continue;
      sets += s.side === 'both' ? 1 : 0.5;
      volumeKg += (weightKg(s) + (e.bodyKg ?? 0)) * (s.reps ?? 0) * (e.plan?.eachSide && s.side === 'both' ? 2 : 1);
    }
  }
  const end = session.endedAt ? new Date(session.endedAt).getTime() : now;
  return {
    exercisesDone: done,
    exercisesTotal: session.exercises.length,
    skipped: session.exercises.filter((e) => e.status === 'skipped').length,
    sets: Math.ceil(sets),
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
    const oneSide = ticked.filter((s) => s.side !== 'right');
    const planned = oneSide.map((s, i): PlannedSet => {
      const old = done.plan?.sets[i];
      const inRange =
        // An open top ("5+") takes any number from the bottom up.
        old?.repsMin != null && s.reps != null && s.reps >= old.repsMin && s.reps <= (old.repsMax ?? Infinity);
      return {
        id: old?.id ?? newId(),
        setType: s.setType,
        repsMin: inRange ? old!.repsMin : s.reps,
        repsMax: inRange ? old!.repsMax : s.reps,
        weight: old?.percent ? null : s.weight,
        weightUnit: s.weight == null || old?.percent ? null : s.unit,
        ...(old?.rpe != null ? { rpe: old.rpe } : {}),
        ...(old?.percent != null ? { percent: old.percent } : {}),
        seconds: s.seconds,
      };
    });
    if (done.plan && items.some((i) => i.id === done.plan!.id)) {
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

/** What to ask of the exercise that takes over: its own saved sets and reps, else those of the one it replaces. */
export function swapPlan(item: SessionExercise, exercise: Exercise, newId: NewId) {
  const timed = exercise.metricType === 'duration';
  const fallback = () => newSet(newId, timed ? { repsMin: null, repsMax: null, seconds: 30 } : {});
  const at = item.plan?.alternates?.findIndex((a) => a.exerciseId === exercise.id) ?? -1;
  const saved = item.plan && at >= 0 ? activateAlternate(item.plan, at, newId) : null;
  const plan: WorkoutExercise | null =
    item.plan &&
    (saved?.sets.length
      ? saved
      : {
          ...(saved ?? { ...item.plan, exerciseId: exercise.id, eachSide: false, modifiers: [] }),
          splitSides: false,
          // A planned weight belongs to the lift it was set for.
          sets: item.plan.sets.map((s) =>
            (s.seconds != null) === timed
              ? { ...s, id: newId(), weight: null, weightUnit: null }
              : { ...fallback(), setType: s.setType },
          ),
        });
  const own = item.sets.filter((s) => s.side !== 'right');
  const all =
    plan?.sets ??
    own.map((s) =>
      timed
        ? { ...fallback(), setType: s.setType }
        : newSet(newId, { setType: s.setType, repsMin: s.reps ?? 10, repsMax: s.reps ?? 10 }),
    );
  // The sets already done count towards the total. With none left it is one more exercise, so it gets them all.
  const ticked = own.filter((s) => s.completedAt != null).length;
  const sets = ticked < all.length ? all.slice(ticked) : all;
  return { sets, plan: plan && { ...plan, ...(ticked ? { id: newId() } : {}), sets } };
}

/**
 * Puts another exercise in the place of one. Sets already ticked stay with the exercise they were done on, and the
 * new one follows it with the sets that were left.
 */
export function swapItem(session: Session, itemId: string, next: SessionExercise): Session {
  return {
    ...session,
    currentId: session.currentId === itemId ? next.id : session.currentId,
    exercises: session.exercises.flatMap((e) => {
      if (e.id !== itemId) return [e];
      const ticked = e.sets.filter((s) => s.completedAt != null);
      return ticked.length ? [withStatus({ ...e, status: 'pending', sets: ticked }), next] : [next];
    }),
  };
}

/** Puts the old exercise back as it was. Sets ticked on the new one in the meantime are kept. */
export function unswap(session: Session, old: SessionExercise, addedId: string, newId: NewId): Session {
  const added = session.exercises.find((e) => e.id === addedId);
  if (!added) return session;
  const exercises = session.exercises.flatMap((e) => {
    if (e.id !== addedId) return e.id === old.id ? [] : [e];
    const ticked = e.sets.filter((s) => s.completedAt != null);
    return ticked.length ? [old, withStatus({ ...e, id: newId(), sets: ticked })] : [old];
  });
  return { ...session, currentId: session.currentId === addedId ? old.id : session.currentId, exercises };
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
