// Made-up workouts for the tests.
import { weekday } from '@/domain/dates';
import { setWeekday, type Schedule } from '@/domain/schedule';
import type { Session, SessionSet } from '@/domain/session';
import type { Exercise, PlannedSet, Workout, WorkoutExercise } from '@/domain/types';

let n = 0;
export const newId = () => `test-${++n}`;

export const plannedSet = (repsMin: number, repsMax: number): PlannedSet => ({
  id: newId(),
  setType: 'working',
  repsMin,
  repsMax,
  weight: null,
  weightUnit: null,
  seconds: null,
});

export const item = (
  exercise: Exercise,
  sets: number,
  [min, max]: [number, number],
  more: Partial<WorkoutExercise> = {},
): WorkoutExercise => ({
  id: newId(),
  exerciseId: exercise.id,
  modifiers: [],
  eachSide: false,
  restSeconds: null,
  note: '',
  sets: Array.from({ length: sets }, () => plannedSet(min, max)),
  ...more,
});

export const workout = (name: string, items: WorkoutExercise[]): Workout => ({
  id: newId(),
  name,
  focus: '',
  estimatedMinutes: null,
  sortOrder: 0,
  archivedAt: null,
  groups: items.map((e, i) => ({ id: newId(), kind: 'single', colourIndex: i % 3, exercises: [e] })),
});

export const loggedSet = (weight: number, reps: number, more: Partial<SessionSet> = {}): SessionSet => ({
  id: newId(),
  setType: 'working',
  side: 'both',
  weight,
  unit: 'lb',
  reps,
  seconds: null,
  distanceM: null,
  rpe: null,
  completedAt: '2026-03-02T17:00:00.000Z',
  ...more,
});

/** A finished workout. Each entry is one planned item, or an exercise on its own, with the sets logged for it. */
export const finished = (
  from: Workout | null,
  localDate: string,
  entries: [Exercise, SessionSet[], WorkoutExercise?][],
): Session => ({
  id: newId(),
  workoutId: from?.id ?? null,
  name: from?.name ?? 'Workout',
  localDate,
  startedAt: `${localDate}T17:00:00.000Z`,
  endedAt: `${localDate}T18:00:00.000Z`,
  status: 'finished',
  note: '',
  restEndsAt: null,
  restSeconds: null,
  currentId: null,
  exercises: entries.map(([exercise, sets, plan]) => ({
    id: newId(),
    exerciseId: exercise.id,
    name: exercise.name,
    group: { key: newId(), kind: 'single', colourIndex: 0 },
    plan: plan ?? null,
    status: 'done',
    swappedFromId: null,
    note: '',
    sets,
  })),
});

/** The workout planned for this weekday, every week. */
export const everyWeekOn = (date: string, planned: Workout): Schedule => ({
  rules: setWeekday([], weekday(date), [planned.id], '2026-01-01', newId),
  overrides: [],
});
