/** @jest-environment node */
import library from '@/data/library.json';
import { listExercises, listMedia, saveExercise, setMedia, setMediaDeleted } from '@/db/exercises';
import { migrate } from '@/db/migrations';
import { seedLibrary, type Library } from '@/db/seed';
import { readSettings, writeSetting } from '@/db/settings';
import type { Db, SqlValue } from '@/db/types';
import { listWorkouts, saveWorkout, setWorkoutDeleted } from '@/db/workouts';
import { groupWithNext, removeExercise, updateItem } from '@/domain/builder';
import { estimateMinutes } from '@/domain/estimate';
import { sampleWorkout } from '@/domain/sample';
import { summariseSets } from '@/domain/summary';

const { DatabaseSync } = require('node:sqlite');

function memoryDb() {
  const sqlite = new DatabaseSync(':memory:');
  const db: Db = {
    execAsync: async (sql) => sqlite.exec(sql),
    runAsync: async (sql, params: SqlValue[]) => sqlite.prepare(sql).run(...params),
    getAllAsync: async (sql, params) => sqlite.prepare(sql).all(...params),
    getFirstAsync: async (sql, params) => sqlite.prepare(sql).get(...params) ?? null,
    withTransactionAsync: async (task) => {
      sqlite.exec('BEGIN');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db, sqlite };
}

async function ready() {
  const { db, sqlite } = memoryDb();
  await migrate(db);
  await seedLibrary(db, library as Library);
  return { db, sqlite };
}

let n = 0;
const newId = () => `id-${++n}`;
const sample = async (db: Db) => {
  const all = await listExercises(db);
  return sampleWorkout(
    (key) => {
      const found = all.find((e) => e.sourceId === key);
      if (!found) throw new Error(`No exercise ${key}`);
      return found;
    },
    newId,
    1,
  );
};

describe('database', () => {
  it('migrates once and seeds safely more than once', async () => {
    const { db } = await ready();
    await migrate(db);
    await seedLibrary(db, { ...(library as Library), version: 'next' });
    expect(await listExercises(db)).toHaveLength(library.exercises.length);
    expect((await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []))?.user_version).toBe(1);
  });

  it('never overwrites an edited exercise or brings back removed media', async () => {
    const { db } = await ready();
    const goblet = (await listExercises(db)).find((e) => e.sourceId === 'Goblet_Squat')!;
    await saveExercise(db, { ...goblet, pinnedNote: 'Heel wedge' });
    const [photos] = await listMedia(db, goblet.id);
    await setMediaDeleted(db, photos.id, true);
    await seedLibrary(db, { ...(library as Library), version: 'next' });
    expect((await listExercises(db)).find((e) => e.id === goblet.id)?.pinnedNote).toBe('Heel wedge');
    expect(await listMedia(db, goblet.id)).toEqual([]);
  });

  it('replaces a YouTube link', async () => {
    const { db } = await ready();
    const [e] = await listExercises(db);
    const link = (id: string, uri: string) =>
      setMedia(db, e.id, { id, kind: 'youtube', uri, startSeconds: null, endSeconds: null });
    await link('m1', 'aaaaaaaaaaa');
    await link('m2', 'bbbbbbbbbbb');
    expect((await listMedia(db, e.id)).filter((m) => m.kind === 'youtube').map((m) => m.uri)).toEqual(['bbbbbbbbbbb']);
  });

  it('builds the sample workout', async () => {
    const { db } = await ready();
    const workout = await sample(db);
    await saveWorkout(db, workout);
    const [saved] = await listWorkouts(db);
    expect(saved).toEqual(workout);
    expect(saved.groups.map((g) => g.exercises.length)).toEqual([1, 3, 3, 3]);
    expect(summariseSets(saved.groups[0].exercises[0])).toBe('5 min');
    expect(summariseSets(saved.groups[2].exercises[2])).toBe('4 × 6 each side');
    expect(estimateMinutes(saved)).toBe(55);
  });

  it('saves edits, undoes them and soft deletes', async () => {
    const { db, sqlite } = await ready();
    const before = await sample(db);
    await saveWorkout(db, before);
    const [first, second] = before.groups[1].exercises;
    let after = removeExercise(before, first.id);
    after = updateItem(after, second.id, { note: 'slow' });
    after = groupWithNext(after, after.groups[1].id);
    await saveWorkout(db, after);
    expect((await listWorkouts(db))[0]).toEqual(after);
    await saveWorkout(db, before);
    expect((await listWorkouts(db))[0]).toEqual(before);
    await setWorkoutDeleted(db, before.id, true);
    expect(await listWorkouts(db)).toEqual([]);
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM workouts').get().n).toBe(1);
  });

  it('stores settings', async () => {
    const { db } = await ready();
    await writeSetting(db, 'unit', 'kg', 'x');
    await writeSetting(db, 'unit', 'lb', 'y');
    expect((await readSettings(db)).unit).toBe('lb');
  });
});
