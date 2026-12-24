import { act } from '@testing-library/react-native';

import { saveSchedule } from '@/db/schedule';
import { getActiveSession } from '@/db/sessions';
import { saveWorkout } from '@/db/workouts';

import { db, freshDb, openApp, settle, touch } from '../support/app';
import { everyWeekOn, item, workout } from '../support/build';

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
