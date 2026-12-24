import type { Session, SessionSet } from '@/domain/session';
import { changeGoal, weekGoal } from '@/domain/goal';
import { setWeekday, type Rule } from '@/domain/schedule';
import { consistency, muscleSets, recovery, volumeLevel, weeklyTotals, weekStreak } from '@/domain/stats';
import type { Exercise } from '@/domain/types';

const set = (over: Partial<SessionSet> = {}): SessionSet => ({
  id: 's',
  setType: 'working',
  side: 'both',
  weight: 100,
  unit: 'kg',
  reps: 5,
  seconds: null,
  distanceM: null,
  rpe: null,
  completedAt: 'x',
  ...over,
});
const session = (localDate: string, sets = [set(), set()]): Session => ({
  id: localDate,
  workoutId: null,
  name: 'A',
  localDate,
  startedAt: `${localDate}T10:00:00.000Z`,
  endedAt: `${localDate}T11:00:00.000Z`,
  status: 'finished',
  note: '',
  restEndsAt: null,
  restSeconds: null,
  currentId: null,
  exercises: [
    {
      id: 'e',
      exerciseId: 'bench',
      name: 'Bench',
      group: { key: 'g', kind: 'single', colourIndex: 0 },
      plan: null,
      status: 'done',
      swappedFromId: null,
      note: '',
      sets,
    },
  ],
});
const exercises = new Map([
  ['bench', { id: 'bench', primaryMuscles: ['chest'], secondaryMuscles: ['triceps'] } as unknown as Exercise],
]);

// 2026-12-21 is a Monday.
test('weekly totals keep empty weeks', () => {
  const weeks = weeklyTotals([session('2026-12-21'), session('2026-12-09')], '2026-12-24', 1, 3);
  expect(weeks.map((w) => [w.start, w.workouts, w.sets, w.volumeKg, w.minutes])).toEqual([
    ['2026-12-07', 1, 2, 1000, 60],
    ['2026-12-14', 0, 0, 0, 0],
    ['2026-12-21', 1, 2, 1000, 60],
  ]);
});

test('helping muscles get half a set and warm-ups none', () => {
  const sets = muscleSets(
    [session('2026-12-21', [set(), set(), set({ setType: 'warmup' })])],
    exercises,
    '2026-12-21',
    '2026-12-27',
  );
  expect([...sets]).toEqual([
    ['chest', 2],
    ['triceps', 1],
  ]);
});

test('left and right sets together count as one', () => {
  const sets = muscleSets(
    [session('2026-12-21', [set({ side: 'left' }), set({ side: 'right' })])],
    exercises,
    '2026-12-21',
    '2026-12-21',
  );
  expect(sets.get('chest')).toBe(1);
});

test('volume levels', () => {
  const target = { low: 10, high: 20 };
  expect([0, 3, 7, 10, 20, 21].map((n) => volumeLevel(n, target))).toEqual([0, 1, 2, 3, 3, 4]);
});

test('the current week never breaks a streak, a missed one does, a frozen one does not', () => {
  const two = (a: string, b: string) => [session(a), session(b)];
  const met = [...two('2026-12-14', '2026-12-16'), ...two('2026-12-07', '2026-12-09')];
  expect(weekStreak(met, '2026-12-24', 1, () => 2).current).toBe(2);
  expect(weekStreak([...met, ...two('2026-12-21', '2026-12-23')], '2026-12-24', 1, () => 2).current).toBe(3);
  const gap = [...two('2026-12-14', '2026-12-16'), ...two('2026-11-30', '2026-12-02')];
  expect(weekStreak(gap, '2026-12-24', 1, () => 2)).toEqual({ current: 1, best: 1 });
  expect(weekStreak(gap, '2026-12-24', 1, () => 2, new Set(['2026-12-07'])).current).toBe(2);
});

test('recovery rises with time since training', () => {
  const at = (h: number) =>
    recovery([session('2026-12-21')], exercises, Date.parse('2026-12-21T11:00:00Z') + h * 3.6e6);
  expect(at(17).get('chest')).toBeCloseTo(0.5);
  expect(at(60).get('chest')).toBe(1);
});

test('the consistency grid leaves out days to come', () => {
  const grid = consistency([session('2026-12-21')], '2026-12-24', 1, 2);
  expect(grid[1].map((d) => d.sets)).toEqual([2, 0, 0, 0, null, null, null]);
});

describe('weekly goal', () => {
  // Week A, with three days, starts on Monday 7 December. Week B has five.
  let n = 0;
  const anchor = '2026-12-07';
  const plan = (days: number[], week: 'A' | 'B', rules: Rule[]) =>
    days.reduce((all, day) => setWeekday(all, day, ['w'], anchor, () => `r${++n}`, week, anchor), rules);
  const schedule = { rules: plan([1, 2, 3, 5, 6], 'B', plan([1, 3, 5], 'A', [])), overrides: [] };
  test('follows the plan of each week', () => {
    expect(['2026-12-07', '2026-12-14', '2026-12-21'].map((w) => weekGoal([], schedule, w))).toEqual([3, 5, 3]);
    expect(weekGoal([], { rules: [], overrides: [] }, '2026-12-07')).toBe(3);
  });
  test('a new number counts from this week, so past weeks are judged as they were', () => {
    const log = changeGoal([], 4, 2, '2026-12-21');
    expect(['2026-12-14', '2026-12-21', '2026-12-28'].map((w) => weekGoal(log, schedule, w))).toEqual([4, 2, 2]);
    const again = changeGoal(log, 2, null, '2026-12-21');
    expect(['2026-12-14', '2026-12-21'].map((w) => weekGoal(again, schedule, w))).toEqual([4, 3]);
  });
});
