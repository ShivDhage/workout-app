/** @jest-environment node */
// Copies the database files before every statement, as if the app were killed there, and opens each copy.
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import library from '@/data/library.json';
import { exportBackup, restoreBackup } from '@/db/backup';
import { listExercises } from '@/db/exercises';
import { migrate } from '@/db/migrations';
import { seedLibrary, type Library } from '@/db/seed';
import { getActiveSession, getSession, saveHeart, saveSession } from '@/db/sessions';
import { listWorkouts, saveWorkout } from '@/db/workouts';
import { sampleWorkout } from '@/domain/sample';
import { buildSession, completeSet } from '@/domain/session';

import { openDb } from './support/db';

let dir: string;
let onStep = () => {};
beforeAll(() => (dir = mkdtempSync(join(tmpdir(), 'kill-'))));
afterAll(() => rmSync(dir, { recursive: true }));

let n = 0;
async function phone(name: string) {
  const path = join(dir, name);
  const { db, sqlite } = openDb(path, () => onStep());
  await migrate(db);
  await seedLibrary(db, library as Library);
  const all = await listExercises(db);
  const newId = () => crypto.randomUUID();
  const workout = sampleWorkout((key) => all.find((e) => e.sourceId === key)!, newId, 1);
  await saveWorkout(db, workout);
  const session = buildSession(
    workout,
    new Map(all.map((e) => [e.id, e])),
    new Map(),
    { unit: 'lb', restSeconds: 90 },
    newId,
  );
  await saveSession(db, session);
  /** The database as it would be found after a kill right now. */
  const killed = async <T>(read: (db: ReturnType<typeof openDb>['db']) => Promise<T>): Promise<T> => {
    const copy = join(dir, `${++n}.db`);
    for (const end of ['', '-wal']) if (existsSync(path + end)) copyFileSync(path + end, copy + end);
    const next = openDb(copy);
    await migrate(next.db);
    const out = await read(next.db);
    expect(next.sqlite.prepare('PRAGMA integrity_check').get().integrity_check).toBe('ok');
    next.sqlite.close();
    return out;
  };
  return { db, sqlite, workout, session, killed };
}

it('a ticked set is there after a kill, and a kill mid-save leaves the set before or after, never half', async () => {
  const { db, session, killed } = await phone('set.db');
  const e = session.exercises[1];
  const next = completeSet(session, e.id, e.sets[0].id, 90);
  const states: Promise<unknown>[] = [];
  onStep = () => void states.push(killed(getActiveSession));
  await saveSession(db, next);
  onStep = () => {};
  const seen = await Promise.all(states);
  expect(seen.length).toBeGreaterThan(20);
  for (const s of seen) expect([JSON.stringify(session), JSON.stringify(next)]).toContain(JSON.stringify(s));
  expect(await killed(getActiveSession)).toEqual(next);
});

it('saving sets does not lose the pulse, and saving the pulse does not lose sets', async () => {
  const { db, session, killed } = await phone('heart.db');
  await saveHeart(db, session.id, { average: 120, count: 3, max: 130 } as never);
  await saveSession(db, { ...session, note: 'x' });
  const back = await killed((d) => getSession(d, session.id));
  expect(back).toMatchObject({ note: 'x', heart: { average: 120 } });
});

it('a kill during a restore leaves the old data or the new data', async () => {
  const { db, session, workout, killed } = await phone('restore.db');
  const backup = await exportBackup(db);
  await saveSession(db, { ...session, note: 'after the backup' });
  const notes: Promise<unknown>[] = [];
  let i = 0;
  onStep = () =>
    void (
      ++i % 200 === 0 &&
      notes.push(killed(async (d) => [(await getActiveSession(d))?.note, (await listWorkouts(d)).length]))
    );
  await restoreBackup(db, backup);
  onStep = () => {};
  for (const s of await Promise.all(notes)) expect(s).toEqual(['after the backup', 1]);
  expect(await killed(async (d) => (await getActiveSession(d))?.note)).toBe('');
  expect(workout.groups.length).toBeGreaterThan(0);
});
