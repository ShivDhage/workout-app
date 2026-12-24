import { listExercises } from '@/db/exercises';
import { listSessions } from '@/db/sessions';

import { db, freshDb, openApp, touch } from '../support/app';

jest.setTimeout(60_000);

const mockFiles = { picked: '' };
jest.mock('@/platform/documents', () => ({ pickText: async () => mockFiles.picked }));

test('imported history keeps weights for exercises the library does not have', async () => {
  await freshDb();
  mockFiles.picked = [
    'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
    '2026-02-02 07:00:00,"Circuit",45m,"Zigzag Sled Heave",1,50,8,0,0,"","",',
    '2026-02-02 07:00:00,"Circuit",45m,"Zigzag Sled Heave",2,55,6,0,0,"","",',
  ].join('\n');
  const screen = await openApp('/import-history');
  await touch(screen.getByText('Choose a file'));
  await touch(screen.getByText('Import 1 workout'));
  const mine = (await listExercises(db)).find((e) => e.isCustom);
  expect(mine).toMatchObject({ name: 'Zigzag Sled Heave', metricType: 'weight_reps' });
  const [session] = await listSessions(db);
  expect(session.exercises[0].sets.map((s) => [s.weight, s.reps])).toEqual([
    [50, 8],
    [55, 6],
  ]);
});
