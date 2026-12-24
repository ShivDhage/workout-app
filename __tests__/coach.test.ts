/** @jest-environment node */
import library from '@/data/library.json';
import { fatigueSigns, readinessScore, suggestedWeights, suggestWeight } from '@/domain/coach';
import { buildWorkout, matchExercise, parseWorkouts } from '@/domain/import';
import { COOLDOWN, mobilityFor, WARMUP } from '@/domain/mobility';
import { blankSet, type SessionSet } from '@/domain/session';
import { QR_LIMIT, workoutText } from '@/domain/share-text';
import { summariseSets } from '@/domain/summary';
import {
  buildTemplate,
  DELOAD,
  EASIER,
  forWeek,
  PROGRAMS,
  programWeek,
  programWeeks,
  recommend,
  TEMPLATES,
} from '@/domain/templates';
import type { Exercise, PlannedSet } from '@/domain/types';

const all = library.exercises.map(
  (e) => ({ ...e, metricType: 'weight_reps', sourceId: e.key, isCustom: false }) as unknown as Exercise,
);
const byKey = new Map(all.map((e) => [e.sourceId!, e]));
const byId = new Map(all.map((e) => [e.id, e]));
const find = (key: string) => {
  const e = byKey.get(key);
  if (!e) throw new Error(`No exercise ${key}`);
  return e;
};
let n = 0;
const newId = () => `id-${++n}`;

test('every template, swap and mobility move exists in the library', () => {
  for (const t of TEMPLATES) expect(buildTemplate(t, find, newId, 0).groups.length).toBeGreaterThan(0);
  for (const swaps of Object.values(EASIER))
    for (const [from, to] of Object.entries(swaps)) expect(find(from).id).not.toBe(find(to).id);
  for (const key of [...Object.values(WARMUP), ...Object.values(COOLDOWN)].flat()) find(key);
  for (const p of PROGRAMS) for (const [, t] of p.days) expect(TEMPLATES.some((x) => x.id === t)).toBe(true);
});

test('limits swap exercises without repeating one', () => {
  const template = TEMPLATES.find((t) => t.id === 'legs')!;
  const built = buildTemplate(template, find, newId, 0, { goal: 'strength', limits: ['knees', 'lower back'] });
  const keys = built.groups.flatMap((g) => g.exercises.map((e) => byId.get(e.exerciseId)!.sourceId));
  expect(keys).not.toContain('Barbell_Squat');
  expect(new Set(keys).size).toBe(keys.length);
});

test('answers lead to a program with the right kit and days', () => {
  expect(recommend({ goal: 'muscle', level: 'new', days: 3, kit: 'gym', limits: [] })[0].id).toBe('full-3');
  expect(recommend({ goal: 'muscle', level: 'years', days: 4, kit: 'dumbbells', limits: [] })[0].id).toBe('db-4');
});

test('program weeks build up and end lighter', () => {
  const weeks = programWeeks(6);
  expect(weeks.map((w) => w.effort)).toEqual([7, 7.5, 8, 8.5, 9, 6]);
  const run = { startsOn: '2026-01-05', weeks, endedOn: null };
  expect(programWeek(run, '2026-01-04')).toBeNull();
  expect(programWeek(run, '2026-02-15')).toEqual({ index: 5, week: DELOAD });
  expect(programWeek(run, '2026-02-16')).toBeNull();
  const workout = buildTemplate(
    TEMPLATES.find((t) => t.id === 'push')!,
    find,
    newId,
    0,
  );
  const light = forWeek(workout, DELOAD);
  expect(light.groups.map((g) => g.exercises[0].sets.length)).toEqual([2, 2, 2, 2, 2]);
  expect(light.groups[0].exercises[0].sets[0].rpe).toBe(6);
  expect(workout.groups[0].exercises[0].sets).toHaveLength(4);
});

const plan = (count: number, repsMin: number, repsMax: number): PlannedSet[] =>
  Array.from({ length: count }, () => ({
    id: newId(),
    setType: 'working',
    repsMin,
    repsMax,
    weight: null,
    weightUnit: null,
    seconds: null,
  }));
const did = (weight: number, reps: number[], rpe: number | null = null): SessionSet[] =>
  reps.map((r) => ({ ...blankSet(newId()), weight, unit: 'lb', reps: r, rpe, completedAt: 'x' }));

test('weight goes up, holds or comes down for a stated reason', () => {
  const sets = plan(3, 8, 12);
  const advise = (past: SessionSet[][], options = {}, planned = sets) =>
    suggestWeight(
      planned,
      past.map((p) => ({ sets: p, plan: planned })),
      'lb',
      5,
      options,
    );
  expect(advise([])).toBeNull();
  expect(advise([did(100, [12, 12, 12])])).toMatchObject({ kind: 'up', weights: [105, 105, 105] });
  expect(advise([did(100, [12, 12, 12], 10)])).toMatchObject({ kind: 'hold', weights: [100, 100, 100] });
  expect(advise([did(100, [12, 12, 12])], { tired: true })).toMatchObject({ kind: 'hold' });
  expect(advise([did(100, [12, 10, 9])])).toMatchObject({ kind: 'hold' });
  // Two good sets out of three are not the plan.
  expect(advise([did(100, [12, 12])])).toMatchObject({ kind: 'hold' });
  expect(advise([did(100, [7, 6, 6]), did(100, [7, 7, 6])])).toMatchObject({ kind: 'down', weights: [90, 90, 90] });
  expect(advise([did(100, [7, 6, 6]), did(100, [9, 8, 8])])?.kind).toBe('hold');
  // Light weights still move.
  expect(advise([did(7, [12, 12, 12])])?.weights[0]).toBeGreaterThan(7);
  // Assistance works the other way round.
  expect(advise([did(60, [12, 12, 12])], { name: 'Assisted dip' })).toBeNull();
});

test('a pyramid is judged set by set, and an open top at its lowest number', () => {
  const steps = [plan(1, 12, 12), plan(1, 10, 10), plan(1, 8, 8)].flat();
  const pyramid = () => [did(90, [12]), did(100, [10]), did(110, [8])].flat();
  const past = [
    { sets: pyramid(), plan: steps },
    { sets: pyramid(), plan: steps },
  ];
  const up = suggestWeight(steps, past, 'lb', 5)!;
  expect(up).toMatchObject({ kind: 'up', weights: [95, 105, 115] });
  const today = pyramid().map((s) => ({ ...s, completedAt: null }));
  expect([...suggestedWeights(today, up, 'lb').values()]).toEqual([95, 105, 115]);

  const open = [{ ...plan(1, 4, 4)[0], repsMax: null }];
  expect(suggestWeight(open, [{ sets: did(200, [6]), plan: open }], 'lb', 5)?.kind).toBe('up');
  // A new rep range starts fresh.
  expect(suggestWeight(plan(3, 4, 6), [{ sets: did(100, [12, 12, 12]), plan: plan(3, 8, 12) }], 'lb', 5)).toBeNull();
});

test('readiness is scored from 0 to 100, and a quiet log shows no fatigue', () => {
  expect(readinessScore({ sleep: 1, soreness: 1, energy: 1, stress: 1 })).toBe(0);
  expect(readinessScore({ sleep: 5, soreness: 5, energy: 5, stress: 5 })).toBe(100);
  expect(fatigueSigns([], [], '2026-01-01', 1)).toEqual([]);
});

test('warm-ups follow the muscles trained', () => {
  expect(mobilityFor(['chest', 'chest', 'triceps'], 'warmup')[0]).toBe('Dynamic_Chest_Stretch');
  expect(mobilityFor([], 'cooldown').length).toBeGreaterThan(2);
});

test('a shared workout comes back the same through the text import', () => {
  for (const template of TEMPLATES) {
    const workout = buildTemplate(template, find, newId, 0);
    const text = workoutText(workout, byId);
    expect(text.length).toBeLessThan(QR_LIMIT);
    const parsed = parseWorkouts(text);
    expect(parsed.errors).toEqual([]);
    expect(parsed.workouts).toHaveLength(1);
    const back = buildWorkout(
      parsed.workouts[0].name!,
      parsed.workouts[0].items,
      (item) => matchExercise(item.name, all).exercise!,
      newId,
      0,
    );
    const shape = (w: typeof workout) =>
      w.groups.map((g) => g.exercises.map((e) => [byId.get(e.exerciseId)!.name, summariseSets(e)]));
    expect(back.name).toBe(workout.name);
    expect(shape(back)).toEqual(shape(workout));
  }
});
