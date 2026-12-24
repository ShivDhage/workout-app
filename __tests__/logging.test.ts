import { addExercise, emptyWorkout, groupWithNext } from '@/domain/builder';
import { setsCsv } from '@/domain/csv';
import { newRecords, oneRepMax, sessionRecords, type LoggedSet } from '@/domain/records';
import {
  adjustRest,
  buildSession,
  completeSet,
  restLeft,
  summary,
  toggleAll,
  updatedWorkout,
  workoutDiffers,
  type Session,
} from '@/domain/session';
import { exerciseHistory, progressPoints } from '@/domain/progress';
import type { Exercise } from '@/domain/types';

let n = 0;
const newId = () => `id-${++n}`;
const exercise = (id: string, patch: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  aliases: [],
  primaryMuscles: ['chest'],
  secondaryMuscles: [],
  equipment: 'dumbbell',
  mechanic: 'compound',
  movementPattern: 'push',
  metricType: 'weight_reps',
  cues: null,
  instructions: '',
  pinnedNote: '',
  defaultRestSeconds: null,
  weightStep: null,
  unitOverride: null,
  trackRecords: true,
  isCustom: false,
  sourceId: id,
  ...patch,
});
const all = new Map(['a', 'b', 'c'].map((id) => [id, exercise(id)]));
const prefs = { unit: 'lb' as const, restSeconds: 90 };
const workout = () => {
  let w = ['a', 'b', 'c'].reduce((x, id) => addExercise(x, all.get(id)!, newId), emptyWorkout(newId, 'A', 1));
  w = groupWithNext(w, w.groups[0].id);
  return w;
};
const start = (last = new Map()) => buildSession(workout(), all, last, prefs, newId, new Date('2026-12-23T12:00:00Z'));
const tick = (s: Session, exerciseIndex: number, setIndex: number, at = new Date('2026-12-23T12:01:00Z')) =>
  completeSet(s, s.exercises[exerciseIndex].id, s.exercises[exerciseIndex].sets[setIndex].id, 90, at);

describe('sessions', () => {
  it('goes back to an exercise that was left out when the last one is finished', () => {
    let s = start();
    s.exercises[2].sets.forEach((_, i) => (s = tick(s, 2, i)));
    expect(s.currentId).toBe(s.exercises[0].id);
  });

  it('prefills from last time, else from the plan', () => {
    const fresh = start();
    expect(fresh.exercises[0].sets[0]).toMatchObject({ weight: null, reps: 10, unit: 'lb', completedAt: null });
    const before = { ...fresh.exercises[0].sets[0], weight: 20, unit: 'kg' as const, reps: 6 };
    const plan = workout();
    const again = (same: boolean) =>
      buildSession(plan, all, new Map([[plan.groups[0].exercises[0].id, { sets: [before], same }]]), prefs, newId);
    // Six reps in another workout do not fit a plan of ten.
    expect(again(false).exercises[0].sets[0]).toMatchObject({ weight: null, reps: 10 });
    expect(again(true).exercises[0].sets.map((s) => [s.weight, s.unit, s.reps])).toEqual([
      [20, 'kg', 6],
      [20, 'kg', 10],
      [20, 'kg', 10],
    ]);
  });

  it('alternates inside a superset and rests after the round', () => {
    let s = tick(start(), 0, 0);
    expect(s.currentId).toBe(s.exercises[1].id);
    expect(s.restEndsAt).toBeNull();
    s = tick(s, 1, 0);
    expect(s.currentId).toBe(s.exercises[0].id);
    expect(s.restSeconds).toBe(90);
    const now = new Date('2026-12-23T12:01:00Z').getTime();
    expect(restLeft(s, now + 30_000)).toBe(60);
    expect(restLeft(adjustRest(s, 15, new Date(now)), now)).toBe(105);
    expect(restLeft(s, now + 500_000)).toBe(0);
  });

  it('moves on when a group is finished', () => {
    let s = start();
    for (const set of [0, 1, 2]) s = tick(tick(s, 0, set), 1, set);
    expect(s.exercises.slice(0, 2).map((e) => e.status)).toEqual(['done', 'done']);
    expect(s.currentId).toBe(s.exercises[2].id);
    for (const set of [0, 1, 2]) s = tick(s, 2, set);
    expect(s.currentId).toBeNull();
    expect(s.restEndsAt).toBeNull();
  });

  it('moves the highlight when a whole exercise is ticked', () => {
    let s = start();
    s = toggleAll(s, s.exercises[0].id);
    expect([s.exercises[0].status, s.currentId]).toEqual(['done', s.exercises[1].id]);
    s = toggleAll(s, s.exercises[0].id);
    expect(s.exercises[0].status).toBe('pending');
  });

  it('counts volume in kg and leaves warm-ups out', () => {
    let s = start();
    s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], weight: 10, unit: 'kg', reps: 5 };
    s.exercises[0].sets[1] = { ...s.exercises[0].sets[1], weight: 100, unit: 'kg', setType: 'warmup' };
    s = tick(tick(s, 0, 0), 0, 1);
    expect(summary(s)).toMatchObject({ sets: 1, volumeKg: 50, exercisesDone: 1, exercisesTotal: 3 });
  });

  it('offers to update the workout with what was done', () => {
    const w = workout();
    let s = buildSession(w, all, new Map(), prefs, newId);
    expect(workoutDiffers(w, updatedWorkout(w, s, all, newId))).toBe(false);
    s.exercises[2].sets[0] = { ...s.exercises[2].sets[0], weight: 40, reps: 8 };
    s = tick(s, 2, 0);
    const next = updatedWorkout(w, s, all, newId);
    expect(workoutDiffers(w, next)).toBe(true);
    expect(next.groups[1].exercises[0].sets).toMatchObject([{ repsMin: 8, weight: 40, weightUnit: 'lb' }]);
    expect(next.groups[0]).toEqual(w.groups[0]);
    const removed = updatedWorkout(w, { ...s, exercises: s.exercises.slice(0, 2) }, all, newId);
    expect(removed.groups).toHaveLength(1);
  });
});

describe('records', () => {
  const set = (weight: number, reps: number, patch: Partial<LoggedSet> = {}): LoggedSet => ({
    setType: 'working',
    weight,
    unit: 'kg',
    reps,
    completedAt: 'x',
    ...patch,
  });
  it('uses Epley for 1 to 12 reps', () => {
    expect(oneRepMax(100, 1)).toBe(100);
    expect(oneRepMax(90, 10)).toBe(120);
    expect(oneRepMax(50, 13)).toBeNull();
  });
  it('needs earlier history and ignores warm-ups', () => {
    expect(newRecords([set(100, 5)], [])).toEqual([]);
    expect(newRecords([set(200, 5, { setType: 'warmup' })], [set(100, 5)])).toEqual([]);
    expect(newRecords([set(105, 5)], [set(100, 5)]).map((r) => r.kind)).toEqual(['heaviest', 'oneRepMax', 'setVolume']);
    expect(newRecords([set(100, 6)], [set(100, 5)]).map((r) => r.kind)).toEqual(['oneRepMax', 'setVolume', 'reps']);
  });
  it('compares a session only with earlier ones', () => {
    const make = (id: string, at: string, kg: number) => ({
      id,
      startedAt: at,
      exercises: [{ exerciseId: 'a', name: 'a', sets: [set(kg, 5)] }],
    });
    const [first, second] = [make('1', '2026-01-01', 50), make('2', '2026-01-02', 60)];
    expect(sessionRecords(second, [first, second], () => true)).toHaveLength(1);
    expect(sessionRecords(first, [first, second], () => true)).toHaveLength(0);
    expect(sessionRecords(second, [first, second], () => false)).toHaveLength(0);
  });
});

describe('history and export', () => {
  it('builds progress points and safe CSV', () => {
    let s = start();
    s.name = '=cmd';
    s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], weight: 20, unit: 'kg' };
    s = tick(s, 0, 0);
    const history = exerciseHistory([s], 'a');
    expect(progressPoints(history)).toMatchObject([{ heaviestKg: 20 }]);
    const csv = setsCsv([s]);
    expect(csv.split('\r\n')).toHaveLength(2);
    expect(csv).toContain("'=cmd,a,1,working,20,kg,10");
  });
});
