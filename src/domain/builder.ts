// Every workout edit is a pure function, so it can be tested and undone.
import type { Exercise, NewId, PlannedSet, Workout, WorkoutExercise, WorkoutGroup, Alternate } from './types';

export const GROUP_COLOURS = 3;

/** Drops empty groups, keeps the warm up first, and renumbers kinds and colours. */
export function tidy(workout: Workout, groups: WorkoutGroup[]): Workout {
  const filled = groups.filter((g) => g.exercises.length > 0);
  const ordered = [...filled.filter((g) => g.kind === 'warmup'), ...filled.filter((g) => g.kind !== 'warmup')];
  let colour = 0;
  return {
    ...workout,
    groups: ordered.map((group) => {
      if (group.kind === 'warmup') return { ...group, colourIndex: 0 };
      const size = group.exercises.length;
      const kind = size === 1 ? 'single' : group.kind === 'circuit' ? 'circuit' : 'superset';
      return { ...group, kind, colourIndex: colour++ % GROUP_COLOURS };
    }),
  };
}

export function emptyWorkout(newId: NewId, name: string, sortOrder: number): Workout {
  return { id: newId(), name, focus: '', estimatedMinutes: null, sortOrder, archivedAt: null, groups: [] };
}

export function newSet(newId: NewId, patch: Partial<PlannedSet> = {}): PlannedSet {
  return {
    id: newId(),
    setType: 'working',
    repsMin: 10,
    repsMax: 10,
    weight: null,
    weightUnit: null,
    seconds: null,
    ...patch,
  };
}

export function newItem(newId: NewId, exercise: Exercise, warmup = false): WorkoutExercise {
  const timed = exercise.metricType === 'duration';
  const patch: Partial<PlannedSet> = {
    setType: warmup ? 'warmup' : 'working',
    ...(timed ? { repsMin: null, repsMax: null, seconds: warmup ? 300 : 30 } : {}),
  };
  return {
    id: newId(),
    exerciseId: exercise.id,
    modifiers: [],
    eachSide: false,
    restSeconds: exercise.defaultRestSeconds,
    note: '',
    sets: Array.from({ length: warmup ? 1 : 3 }, () => newSet(newId, patch)),
  };
}

export function addExercise(workout: Workout, exercise: Exercise, newId: NewId, warmup = false): Workout {
  const item = newItem(newId, exercise, warmup);
  const existing = warmup ? workout.groups.find((g) => g.kind === 'warmup') : undefined;
  if (existing) {
    return tidy(
      workout,
      workout.groups.map((g) => (g === existing ? { ...g, exercises: [...g.exercises, item] } : g)),
    );
  }
  const group: WorkoutGroup = { id: newId(), kind: warmup ? 'warmup' : 'single', colourIndex: 0, exercises: [item] };
  return tidy(workout, [...workout.groups, group]);
}

export function removeExercise(workout: Workout, itemId: string): Workout {
  return tidy(
    workout,
    workout.groups.map((g) => ({ ...g, exercises: g.exercises.filter((e) => e.id !== itemId) })),
  );
}

export function updateItem(workout: Workout, itemId: string, patch: Partial<WorkoutExercise>): Workout {
  return {
    ...workout,
    groups: workout.groups.map((g) => ({
      ...g,
      exercises: g.exercises.map((e) => (e.id === itemId ? { ...e, ...patch } : e)),
    })),
  };
}

function swap<T>(list: T[], a: number, b: number): T[] {
  const next = [...list];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

/** Moves within a superset first. At the edge of a group, the whole group moves. */
export function moveItem(workout: Workout, itemId: string, delta: -1 | 1): Workout {
  const groupIndex = workout.groups.findIndex((g) => g.exercises.some((e) => e.id === itemId));
  if (groupIndex < 0) return workout;
  const group = workout.groups[groupIndex];
  const index = group.exercises.findIndex((e) => e.id === itemId);
  const target = index + delta;
  if (target >= 0 && target < group.exercises.length) {
    return tidy(
      workout,
      workout.groups.map((g) => (g === group ? { ...g, exercises: swap(g.exercises, index, target) } : g)),
    );
  }
  return moveGroup(workout, group.id, groupIndex + delta);
}

/** Puts a group at a new position. The warm up stays first. */
export function moveGroup(workout: Workout, groupId: string, toIndex: number): Workout {
  const from = workout.groups.findIndex((g) => g.id === groupId);
  if (from < 0 || workout.groups[from].kind === 'warmup') return workout;
  const first = workout.groups.some((g) => g.kind === 'warmup') ? 1 : 0;
  const to = Math.min(Math.max(toIndex, first), workout.groups.length - 1);
  const groups = [...workout.groups];
  const [group] = groups.splice(from, 1);
  groups.splice(to, 0, group);
  return tidy(workout, groups);
}

export function canGroupWithNext(workout: Workout, groupId: string): boolean {
  const index = workout.groups.findIndex((g) => g.id === groupId);
  return index >= 0 && index < workout.groups.length - 1 && workout.groups[index].kind !== 'warmup';
}

export function groupWithNext(workout: Workout, groupId: string): Workout {
  if (!canGroupWithNext(workout, groupId)) return workout;
  const index = workout.groups.findIndex((g) => g.id === groupId);
  const next = workout.groups[index + 1];
  const merged: WorkoutGroup = {
    ...workout.groups[index],
    kind: 'superset',
    exercises: [...workout.groups[index].exercises, ...next.exercises],
  };
  return tidy(
    workout,
    workout.groups.flatMap((g, i) => (i === index ? [merged] : i === index + 1 ? [] : [g])),
  );
}

export function ungroup(workout: Workout, groupId: string, newId: NewId): Workout {
  return tidy(
    workout,
    workout.groups.flatMap((g) =>
      g.id !== groupId || g.kind === 'warmup'
        ? [g]
        : g.exercises.map((e, i) => ({
            id: i === 0 ? g.id : newId(),
            kind: 'single' as const,
            colourIndex: 0,
            exercises: [e],
          })),
    ),
  );
}

export function duplicateWorkout(workout: Workout, newId: NewId, sortOrder: number): Workout {
  return {
    ...workout,
    id: newId(),
    name: `${workout.name} copy`,
    sortOrder,
    archivedAt: null,
    groups: workout.groups.map((g) => ({
      ...g,
      id: newId(),
      exercises: g.exercises.map((e) => ({ ...e, id: newId(), sets: e.sets.map((s) => ({ ...s, id: newId() })) })),
    })),
  };
}

export function exerciseCount(workout: Workout): { exercises: number; warmup: boolean } {
  return {
    exercises: workout.groups.filter((g) => g.kind !== 'warmup').reduce((n, g) => n + g.exercises.length, 0),
    warmup: workout.groups.some((g) => g.kind === 'warmup'),
  };
}

const withoutId = ({ id: _, ...set }: PlannedSet) => set;

/** Trades the exercise with one of its alternates, so switching back loses nothing. */
export function activateAlternate(item: WorkoutExercise, index: number, newId: NewId): WorkoutExercise {
  const chosen = item.alternates?.[index];
  if (!chosen) return item;
  const current: Alternate = {
    exerciseId: item.exerciseId,
    eachSide: item.eachSide,
    modifiers: item.modifiers,
    sets: item.sets.map(withoutId),
  };
  return {
    ...item,
    exerciseId: chosen.exerciseId,
    eachSide: chosen.eachSide,
    modifiers: chosen.modifiers,
    sets: chosen.sets.map((set) => ({ ...set, id: newId() })),
    alternates: item.alternates!.map((a, i) => (i === index ? current : a)),
  };
}

/** Adds a stand-in with the same sets and reps, or its own defaults when one is timed and the other is not. */
export function addAlternate(item: WorkoutExercise, exercise: Exercise, newId: NewId): WorkoutExercise {
  const existing = item.alternates ?? [];
  if (exercise.id === item.exerciseId || existing.some((a) => a.exerciseId === exercise.id)) return item;
  const timed = item.sets.some((s) => s.seconds != null);
  const sets = timed === (exercise.metricType === 'duration') ? item.sets : newItem(newId, exercise).sets;
  const added: Alternate = {
    exerciseId: exercise.id,
    eachSide: item.eachSide,
    modifiers: [],
    // A target weight belongs to the exercise it was set for.
    sets: sets.map((s) => ({ ...withoutId(s), weight: null, weightUnit: null })),
  };
  return { ...item, alternates: [...existing, added] };
}
