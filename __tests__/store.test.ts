/** @jest-environment node */
import { getActiveSession, listSessions, saveSession } from '@/db/sessions';
import { migrate } from '@/db/migrations';
import { createStore } from '@/state/store';
import type { Exercise } from '@/domain/types';

import { finished, loggedSet } from './support/build';
import { memoryDb } from './support/db';

const lift = { id: 'lift', name: 'Sled Push' } as Exercise;
const idle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
};

async function open() {
  const { db } = memoryDb();
  await migrate(db);
  await db.runAsync(
    `INSERT INTO exercises (id, name, aliases, primary_muscles, secondary_muscles, equipment, movement_pattern,
       metric_type, instructions, pinned_note, track_records, is_custom, created_at, updated_at)
     VALUES ('lift', 'Sled Push', '[]', '[]', '[]', 'other', 'push', 'weight_reps', '', '', 1, 0, 'x', 'x')`,
    [],
  );
  const store = createStore(db);
  const runs = { history: 0, active: 0, settings: 0 };
  const watch = (key: keyof typeof runs, query: Parameters<typeof store.watch>[1], live = false, listener = () => {}) =>
    store.watch(
      key,
      (d) => {
        runs[key] += 1;
        return query(d);
      },
      live,
      listener,
    );
  return { store, runs, watch };
}
const running = { ...finished(null, '2026-03-02', [[lift, [loggedSet(40, 8)]]]), status: 'active' as const };

test('a tap while logging reruns the workout on screen, not the history behind it', async () => {
  const { store, runs, watch } = await open();
  watch('history', listSessions);
  watch('active', getActiveSession, true);
  watch('settings', (db) => db.getAllAsync('SELECT * FROM settings', []));
  await idle();
  expect(runs).toEqual({ history: 1, active: 1, settings: 1 });

  await store.write(async (db) => {
    await saveSession(db, running);
    return 'live';
  });
  await idle();
  expect(runs).toEqual({ history: 1, active: 2, settings: 1 });
  expect(store.peek('active')).toMatchObject({ id: running.id });

  await store.write((db) => saveSession(db, { ...running, status: 'finished' }, running));
  await idle();
  expect(runs).toEqual({ history: 2, active: 3, settings: 1 });
  expect(store.peek('history')).toHaveLength(1);
});

test('the same question asked twice is read once, and forgotten when nobody asks', async () => {
  const { store, runs, watch } = await open();
  const stop = [watch('history', listSessions), watch('history', listSessions)];
  await idle();
  expect(runs.history).toBe(1);
  stop.forEach((s) => s());
  expect(store.peek('history')).toBeUndefined();
});

test('a write that fails is reported and does not block the next one', async () => {
  const { store, watch } = await open();
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  watch('history', listSessions);
  await expect(
    store.write(async () => {
      throw new Error('disk full');
    }),
  ).rejects.toThrow('disk full');
  await store.write((db) => saveSession(db, { ...running, status: 'finished' }));
  await idle();
  expect(store.peek('history')).toHaveLength(1);
  log.mockRestore();
});
