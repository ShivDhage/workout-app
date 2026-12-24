import { listEntries } from '@/db/diary';
import { readSettings, writeSetting } from '@/db/settings';

import { db, freshDb, openApp, pick } from '../support/app';
import { newId } from '../support/build';

jest.setTimeout(60_000);

jest.mock('@/platform/track', () => ({
  startTracking: async () => ({ ok: true, background: false }),
  stopTracking: async () => {},
}));

const unfinished = {
  id: 'run-1',
  kind: 'run',
  startedAt: '2026-03-02T07:00:00.000Z',
  banked: 0,
  resumedAt: Date.parse('2026-03-02T07:00:00.000Z'),
  route: Array.from({ length: 11 }, (_, i) => ({
    lat: 10 + i * 0.001,
    lon: 10,
    at: Date.parse('2026-03-02T07:00:00.000Z') + i * 30_000,
    alt: null,
  })),
  gap: false,
  background: false,
};

test('starting a ride does not overwrite a run that was cut off', async () => {
  await freshDb();
  await writeSetting(db, 'live_activity', JSON.stringify(unfinished), newId());
  const screen = await openApp('/cardio');
  const seen = await pick(screen.getByText('Ride'), 'Save it, then start');
  expect(seen).toContain('Continue it');
  const [saved] = await listEntries(db, 'activities');
  expect(saved).toMatchObject({ id: 'run-1', kind: 'run', seconds: 300 });
  expect(saved.distanceM).toBeGreaterThan(1000);
  expect(JSON.parse((await readSettings(db)).live_activity)).toMatchObject({ kind: 'ride' });
});
