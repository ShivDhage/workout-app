// Opens every route there is, found from the files, so a new screen is covered the day it is added.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup } from '@testing-library/react-native';

import { saveEntry } from '@/db/diary';
import { saveSchedule } from '@/db/schedule';
import { saveSession } from '@/db/sessions';
import { saveWorkout } from '@/db/workouts';
import { localDate } from '@/domain/dates';
import { buildSession } from '@/domain/session';

import { db, freshDb, openApp } from '../support/app';
import { everyWeekOn, finished, item, loggedSet, newId, workout } from '../support/build';

const routes = readdirSync(join(__dirname, '../../src/app'), { recursive: true })
  .map(String)
  .filter((f) => /\.tsx$/.test(f) && !/_layout|\.web\.tsx$/.test(f))
  .map(
    (f) =>
      '/' +
      f
        .replace(/\.tsx$/, '')
        .replace(/\([^)]*\)\//g, '')
        .replace(/(^|\/)index$/, ''),
  )
  .sort();

/** What each [id] stands for. A new route with an id has to say so here. */
const IDS: Record<string, 'exercise' | 'workout' | 'done' | 'run'> = {
  '/exercises/[id]': 'exercise',
  '/edit-exercise/[id]': 'exercise',
  '/progress/[id]': 'exercise',
  '/workouts/[id]': 'workout',
  '/edit-workout/[id]': 'workout',
  '/edit-sets/[workoutId]': 'workout',
  '/qr/[id]': 'workout',
  '/history/[id]': 'done',
  '/summary/[id]': 'done',
  '/cardio/[id]': 'run',
};
/** Only a camera picture. */
const NO_WORDS = ['/food/scan'];

/** A few made-up workouts, one of them under way. */
async function used() {
  const exercise = await freshDb();
  const press = exercise('Dumbbell Floor Press');
  const plan = workout('Push', [item(press, 3, [8, 10])]);
  const [planned] = plan.groups[0].exercises;
  const today = localDate();
  const done = finished(plan, today, [[press, [loggedSet(50, 8), loggedSet(50, 8)], planned]]);
  const live = buildSession(plan, new Map([[press.id, press]]), new Map(), { unit: 'lb', restSeconds: 90 }, newId);
  await saveWorkout(db, plan);
  await saveSession(db, done);
  await saveSession(db, live);
  await saveSchedule(db, everyWeekOn(today, plan));
  await saveEntry(db, 'activities', {
    id: 'run',
    kind: 'run',
    localDate: today,
    startedAt: new Date().toISOString(),
    seconds: 1800,
    distanceM: 5000,
    climbM: 20,
    calories: 300,
    averageHr: 140,
    details: null,
    route: null,
    note: '',
  });
  const ids = { exercise: press.id, workout: plan.id, done: done.id, run: 'run' };
  const query: Record<string, string> = {
    '/edit-sets/[workoutId]': `?item=${planned.id}`,
    '/story': `?workoutId=${plan.id}`,
    '/add-past': `?workoutId=${plan.id}`,
    '/pick-exercise': `?sessionId=${live.id}`,
  };
  return (route: string) =>
    route.replace(/\[\w+\]/, () => {
      if (!IDS[route]) throw new Error(`Say in IDS what the id of ${route} is`);
      return ids[IDS[route]];
    }) + (query[route] ?? '');
}

jest.setTimeout(60_000);
let errors: jest.SpyInstance;
beforeEach(() => (errors = jest.spyOn(console, 'error').mockImplementation(() => {})));
afterEach(async () => {
  await cleanup();
  errors.mockRestore();
});

test.each(routes)('%s opens without an error', async (route) => {
  const address = await used();
  const screen = await openApp(address(route));
  expect(errors.mock.calls.map((c) => String(c[0]).slice(0, 300))).toEqual([]);
  if (!NO_WORDS.includes(route)) expect(screen.queryAllByText(/\w/)).not.toHaveLength(0);
});
