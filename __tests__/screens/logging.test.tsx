import { fireEvent } from '@testing-library/react-native';

import { getActiveSession, listSessions, saveSession } from '@/db/sessions';
import { saveWorkout } from '@/db/workouts';
import { saveSchedule } from '@/db/schedule';
import { localDate } from '@/domain/dates';
import { buildSession } from '@/domain/session';
import type { Exercise, Workout } from '@/domain/types';

import { db, freshDb, openApp, pick, settle, touch } from '../support/app';
import { everyWeekOn, finished, item, loggedSet, newId, workout } from '../support/build';

jest.setTimeout(60_000);

let press: Exercise;
let dips: Exercise;
let plan: Workout;

async function begin() {
  const session = buildSession(
    plan,
    new Map([press, dips].map((e) => [e.id, e])),
    new Map(),
    { unit: 'lb', restSeconds: 90 },
    newId,
  );
  await saveSession(db, session);
}

beforeEach(async () => {
  const find = await freshDb();
  press = find('Dumbbell Floor Press');
  dips = find('Bench Dips');
  plan = workout('Circuit', [
    item(press, 3, [8, 12], {
      alternates: [{ exerciseId: dips.id, eachSide: false, modifiers: [], sets: [] }],
    }),
  ]);
  await saveWorkout(db, plan);
});

test('a number typed with the keypad still open is the one that is logged', async () => {
  await begin();
  const screen = await openApp('/session');
  await touch(screen.getByLabelText(/^weight for set 1: .*Edit$/));
  await fireEvent.changeText(screen.getByLabelText('weight for set 1'), '62.5');
  await touch(screen.getByLabelText('Set 1 done'));
  const [first] = (await getActiveSession(db))!.exercises[0].sets;
  expect(first).toMatchObject({ weight: 62.5, unit: 'lb' });
  expect(first.completedAt).not.toBeNull();
});

test('swapping keeps the sets already logged, and undo puts the exercise back', async () => {
  await begin();
  const screen = await openApp('/session');
  await touch(screen.getByLabelText('Set 1 done'));
  await pick(screen.getByText('Swap'), 'Bench Dips');
  const swapped = (await getActiveSession(db))!.exercises;
  expect(swapped.map((e) => [e.name, e.sets.filter((s) => s.completedAt).length, e.sets.length])).toEqual([
    [press.name, 1, 1],
    [dips.name, 0, 2],
  ]);
  await touch(screen.getByText('Undo'));
  const back = (await getActiveSession(db))!.exercises;
  expect(back.map((e) => [e.name, e.sets.filter((s) => s.completedAt).length, e.sets.length])).toEqual([
    [press.name, 1, 3],
  ]);
});

test('the swapped-out sets reach history when the workout is finished', async () => {
  await begin();
  const screen = await openApp('/session');
  await touch(screen.getByLabelText('Set 1 done'));
  await pick(screen.getByText('Swap'), 'Bench Dips');
  await touch(screen.getByText('Finish'));
  const [done] = await listSessions(db);
  expect(done.exercises[0]).toMatchObject({ exerciseId: press.id });
  expect(done.exercises[0].sets.filter((s) => s.completedAt)).toHaveLength(1);
});

test('starting a workout fills in what was lifted in it, not in another one with the same exercise', async () => {
  const heavy = workout('Halves', [item(press, 3, [3, 5])]);
  await saveWorkout(db, heavy);
  await saveSession(
    db,
    finished(plan, '2026-03-02', [
      [press, [loggedSet(40, 12), loggedSet(40, 11), loggedSet(40, 10)], plan.groups[0].exercises[0]],
    ]),
  );
  await saveSession(
    db,
    finished(heavy, '2026-03-04', [
      [press, [loggedSet(75, 5), loggedSet(75, 5), loggedSet(75, 4)], heavy.groups[0].exercises[0]],
    ]),
  );
  await saveSchedule(db, everyWeekOn(localDate(), plan));
  const screen = await openApp('/start');
  await settle();
  const session = await getActiveSession(db);
  expect(session?.exercises[0].sets.map((s) => [s.weight, s.reps])).toEqual([
    [40, 12],
    [40, 11],
    [40, 10],
  ]);
  expect(screen.getByText('Last time 40 × 12')).toBeTruthy();
});

test('each set shows the unit it was logged in', async () => {
  await begin();
  const session = (await getActiveSession(db))!;
  const [first, second, third] = session.exercises[0].sets;
  const sets = [
    { ...first, weight: 30, unit: 'kg' as const, completedAt: '2026-03-02T17:00:00.000Z' },
    { ...second, weight: 65, unit: 'lb' as const },
    { ...third, weight: 70, unit: 'lb' as const },
  ];
  await saveSession(db, { ...session, exercises: [{ ...session.exercises[0], sets }] });
  const screen = await openApp('/session');
  expect(screen.getByLabelText('weight for set 1: 30 kg. Edit')).toBeTruthy();
  expect(screen.getByLabelText('weight for set 3: 70 lb. Edit')).toBeTruthy();
  await touch(screen.getByLabelText('More weight for set 2'));
  expect((await getActiveSession(db))!.exercises[0].sets.map((s) => [s.weight, s.unit])).toEqual([
    [30, 'kg'],
    [70, 'lb'],
    [70, 'lb'],
  ]);
});
