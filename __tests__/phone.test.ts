/** @jest-environment node */
import { addReading, hoursAsleep, parseHeartRate, summariseHeart } from '@/domain/heart';
import { lockScreenState, weekAhead } from '@/domain/lock-screen';
import type { Session, SessionSet } from '@/domain/session';
import type { Workout } from '@/domain/types';

const { readFileSync } = require('node:fs');
const base64 = (...bytes: number[]) => btoa(String.fromCharCode(...bytes));

test('reads one and two byte heart rates, and ignores a strap that is off', () => {
  expect(parseHeartRate(base64(0x16, 72, 0, 4))).toBe(72);
  expect(parseHeartRate(base64(0x01, 0x90, 0x00))).toBe(144);
  expect(parseHeartRate(base64(0x00, 0))).toBeNull();
  expect(parseHeartRate(base64(0x01, 90))).toBeNull();
});

test('averages readings one at a time', () => {
  expect(summariseHeart([100, 120, 140])).toEqual({ average: 120, max: 140, readings: 3 });
  expect(summariseHeart([])).toBeNull();
  expect(addReading({ average: 120, max: 140, readings: 3 }, 160).average).toBe(130);
});

test('counts sleep that two devices recorded once', () => {
  const h = 3_600_000;
  expect(
    hoursAsleep([
      { start: 2 * h, end: 5 * h },
      { start: 0, end: 3 * h },
      { start: 1 * h, end: 2 * h },
      { start: 6 * h, end: 7 * h },
    ]),
  ).toBe(6);
});

const set = (reps: number, completedAt: string | null, weight: number | null = 135) =>
  ({ id: `${reps}`, setType: 'working', weight, unit: 'lb', reps, seconds: null, completedAt }) as SessionSet;
const session = (sets: SessionSet[], more: Partial<Session> = {}) =>
  ({
    currentId: 'a',
    restEndsAt: null,
    restSeconds: null,
    exercises: [{ id: 'a', name: 'Bench press', status: 'pending', sets }],
    ...more,
  }) as unknown as Session;

test('the lock screen shows the next set and the rest', () => {
  const state = lockScreenState(
    session([set(8, 'x'), set(6, null)], { restEndsAt: '2026-01-01T00:01:30.000Z', restSeconds: 90 }),
  );
  expect(state).toMatchObject({ title: 'Bench press', detail: 'Set 2 of 2 · 135 lb × 6 reps', done: 1, total: 2 });
  expect(state.restEnd! - state.restStart!).toBe(90);
  expect(lockScreenState(session([set(8, 'x')])).title).toBe('All sets done');
  // No made-up numbers for a set without a weight.
  expect(lockScreenState(session([set(8, null, null)])).detail).toBe('Set 1 of 1 · 8 reps');
});

test('the widget gets a week with rest days left empty', () => {
  const workout = { id: 'w', name: 'Push', groups: [] } as unknown as Workout;
  const rules = [
    {
      id: 'r',
      weekday: 5,
      workoutId: 'w',
      sortOrder: 0,
      startsOn: '2026-01-01',
      endsOn: null,
      week: null,
      anchor: null,
    },
  ];
  const week = weekAhead({ rules, overrides: [] } as never, [workout], '2026-01-01');
  expect(week).toHaveLength(7);
  expect(week.map((d) => d.name)).toEqual(['', 'Push', '', '', '', '', '']);
});

test('the app and the widget describe the lock screen in the same way', () => {
  const name = 'WorkoutActivityAttributes.swift';
  expect(readFileSync(`targets/widget/${name}`, 'utf8')).toBe(readFileSync(`modules/lock-screen/ios/${name}`, 'utf8'));
});
