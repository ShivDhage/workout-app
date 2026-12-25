import { fireEvent } from '@testing-library/react-native';

import { listExercises } from '@/db/exercises';
import { listWorkouts } from '@/db/workouts';

import { db, freshDb, openApp, settle, touch } from '../support/app';

jest.setTimeout(60_000);

test('a pasted workout uses the library for names it goes by at the gym', async () => {
  const find = await freshDb();
  const screen = await openApp('/import');
  await fireEvent.changeText(
    screen.getByLabelText('Paste or type your workout'),
    'Made-up day:\nNeutral grip pull-ups [2][4-6]\nChest-supported row [2][9-11] or half-kneeling landmine press [2][7-9 each side]',
  );
  await settle();
  expect(screen.queryByText(/New exercise|Check:|\(new\)/)).toBeNull();
  await touch(screen.getByText('Import workout'));

  const [saved] = await listWorkouts(db);
  const items = saved.groups.flatMap((g) => g.exercises);
  expect(items.map((e) => e.exerciseId)).toEqual([find('Neutral grip pull-up').id, find('Dumbbell Incline Row').id]);
  expect(items[1].alternates?.map((a) => a.exerciseId)).toEqual([find('Half-kneeling landmine press').id]);
  expect((await listExercises(db)).filter((e) => e.isCustom)).toEqual([]);
});
