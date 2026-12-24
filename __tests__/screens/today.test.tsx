import { act } from '@testing-library/react-native';

import { saveSchedule } from '@/db/schedule';
import { getActiveSession, saveSession } from '@/db/sessions';
import { saveWorkout } from '@/db/workouts';
import { addDays } from '@/domain/dates';
import { setWeekday, type Rule } from '@/domain/schedule';

import { db, freshDb, openApp, settle, touch } from '../support/app';
import { everyWeekOn, finished, item, loggedSet, newId, workout } from '../support/build';

jest.setTimeout(60_000);
afterEach(() => jest.useRealTimers());

// 2026-03-10 is a Tuesday. The time has no zone, so it is local, like the phone's clock.
const at = (time: string) => jest.useFakeTimers({ now: new Date(time) });

test('Today moves on at midnight while the app stays open', async () => {
  const find = await freshDb();
  const press = find('Dumbbell Floor Press');
  const tuesday = workout('Circuit', [item(press, 3, [8, 12])]);
  const wednesday = workout('Halves', [item(press, 3, [8, 12])]);
  await saveWorkout(db, tuesday);
  await saveWorkout(db, wednesday);
  const [a, b] = [everyWeekOn('2026-03-10', tuesday), everyWeekOn('2026-03-11', wednesday)];
  await saveSchedule(db, { rules: [...a.rules, ...b.rules], overrides: [] });

  at('2026-03-10T23:58:00');
  const screen = await openApp('/');
  expect(screen.getByText('Tue 10 March')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(3 * 60_000));
  await settle();
  expect(screen.getByText('Wed 11 March')).toBeTruthy();
  await touch(screen.getByText('Start workout'));
  expect(await getActiveSession(db)).toMatchObject({ name: 'Halves', localDate: '2026-03-11' });
});

test('a streak survives weeks that alternate between three and five days', async () => {
  const find = await freshDb();
  const press = find('Dumbbell Floor Press');
  const plan = workout('Circuit', [item(press, 3, [8, 12])]);
  await saveWorkout(db, plan);
  // Week A starts on Monday 2 February.
  const anchor = '2026-02-02';
  const days = { A: [1, 3, 5], B: [1, 2, 3, 5, 6] } as const;
  let rules: Rule[] = [];
  for (const week of ['A', 'B'] as const)
    for (const day of days[week]) rules = setWeekday(rules, day, [plan.id], anchor, newId, week, anchor);
  await saveSchedule(db, { rules, overrides: [] });
  for (let w = 0; w < 4; w++)
    for (const day of days[w % 2 ? 'B' : 'A'])
      await saveSession(db, finished(plan, addDays(anchor, w * 7 + day - 1), [[press, [loggedSet(40, 10)]]]));

  // Monday after those four weeks, before training.
  at('2026-03-02T09:00:00');
  const screen = await openApp('/awards');
  expect(screen.getByText(/^4 weeks$/)).toBeTruthy();
  expect(screen.getByText(/which is 3 days this week\. Best: 4\./)).toBeTruthy();
});
