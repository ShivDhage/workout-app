/** @jest-environment node */
import library from '@/data/library.json';
import { listExercises, listMedia, saveExercise, setMedia, setMediaDeleted } from '@/db/exercises';
import { MIGRATIONS, migrate } from '@/db/migrations';
import { seedLibrary, type Library } from '@/db/seed';
import { readSettings, patchSetting, writeSetting } from '@/db/settings';
import type { Db } from '@/db/types';
import { exportBackup, parseBackup, restoreBackup, SINCE } from '@/db/backup';
import { bestOneRepMax, getActiveSession, lastSets, listSessions, saveSession, slotsOf } from '@/db/sessions';
import { buildSession, completeSet } from '@/domain/session';
import { readSchedule, saveSchedule } from '@/db/schedule';
import { setWeekday } from '@/domain/schedule';
import { listWorkouts, saveWorkout, setWorkoutDeleted } from '@/db/workouts';
import { groupWithNext, removeExercise, updateItem } from '@/domain/builder';
import { estimateMinutes } from '@/domain/estimate';
import { matchExercise } from '@/domain/import';
import { sampleWorkout } from '@/domain/sample';
import { summariseSets } from '@/domain/summary';

import { memoryDb } from './support/db';
import { finished, item, loggedSet, workout } from './support/build';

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
    expect((await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []))?.user_version).toBe(
      MIGRATIONS.length,
    );
  });

  it('never overwrites an edited exercise or brings back removed media', async () => {
    const { db } = await ready();
    const goblet = (await listExercises(db)).find((e) => e.sourceId === 'Goblet_Squat')!;
    await saveExercise(db, { ...goblet, name: 'My goblet squat' });
    const [photos] = await listMedia(db, goblet.id);
    await setMediaDeleted(db, photos.id, true);
    await seedLibrary(db, { ...(library as Library), version: 'next' });
    expect((await listExercises(db)).find((e) => e.id === goblet.id)?.name).toBe('My goblet squat');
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

describe('logging and backup', () => {
  async function logged() {
    const { db } = await ready();
    const workout = await sample(db);
    await saveWorkout(db, workout);
    const exercises = new Map((await listExercises(db)).map((e) => [e.id, e]));
    const session = buildSession(workout, exercises, new Map(), { unit: 'lb', restSeconds: 90 }, newId);
    await saveSession(db, session);
    return { db, workout, session };
  }

  it('keeps every ticked set of an unfinished workout', async () => {
    const { db, session } = await logged();
    const e = session.exercises[1];
    const next = completeSet(session, e.id, e.sets[0].id, 90);
    await saveSession(db, next);
    expect(await getActiveSession(db)).toEqual(next);
    expect(await listSessions(db)).toEqual([]);
  });

  it('leaves history alone when the workout changes, and finds last time', async () => {
    const { db, workout, session } = await logged();
    const e = session.exercises[1];
    const ticked = completeSet(session, e.id, e.sets[0].id, 90);
    await saveSession(db, { ...ticked, status: 'finished', endedAt: new Date().toISOString() });
    await saveWorkout(db, removeExercise(workout, e.plan!.id));
    const [kept] = await listSessions(db);
    expect(kept.exercises.map((x) => x.name)).toContain(e.name);
    const slot = { key: 'x', exerciseId: e.exerciseId, workoutId: workout.id, planId: e.plan!.id };
    expect((await lastSets(db, [slot])).get('x')).toMatchObject({ same: true, sets: [{ id: e.sets[0].id }] });
    expect((await lastSets(db, [{ ...slot, workoutId: 'other' }])).get('x')!.same).toBe(false);
  });

  it('restores a backup onto a fresh install so it matches', async () => {
    const { db } = await logged();
    const text = JSON.stringify(await exportBackup(db));
    const fresh = (await ready()).db;
    await restoreBackup(fresh, parseBackup(text));
    expect((await exportBackup(fresh)).tables).toEqual(JSON.parse(text).tables);
    expect(() => parseBackup('{}')).toThrow();
  });
});

describe('schedule storage', () => {
  it('saves, removes and hides rules for archived workouts', async () => {
    const { db } = await ready();
    const workout = await sample(db);
    await saveWorkout(db, workout);
    const rules = setWeekday([], 1, [workout.id], '2026-12-21', newId);
    await saveSchedule(db, { rules, overrides: [] });
    expect((await readSchedule(db)).rules).toEqual(rules);
    await saveWorkout(db, { ...workout, archivedAt: '2026-12-22' });
    expect((await readSchedule(db)).rules).toEqual([]);
    await saveWorkout(db, workout);
    expect((await readSchedule(db)).rules).toEqual(rules);
    await saveSchedule(db, { rules: [], overrides: [] });
    expect((await readSchedule(db)).rules).toEqual([]);
  });
});

describe('JSON settings', () => {
  it('keeps both of two quick changes', async () => {
    const { db } = await ready();
    await patchSetting(db, 'story_options', { card: 'dark' }, newId());
    await patchSetting(db, 'story_options', { weights: true }, newId());
    expect(JSON.parse((await readSettings(db)).story_options)).toEqual({ card: 'dark', weights: true });
  });
});

describe('alternates storage', () => {
  it('saves them with the workout', async () => {
    const { db } = await ready();
    const workout = await sample(db);
    const first = workout.groups[1].exercises[0];
    const other = workout.groups[2].exercises[0];
    first.alternates = [{ exerciseId: other.exerciseId, eachSide: false, modifiers: [], sets: [] }];
    await saveWorkout(db, workout);
    const read = (await listWorkouts(db)).find((w) => w.id === workout.id)!;
    expect(read.groups[1].exercises[0].alternates).toEqual(first.alternates);
    expect(read.groups[2].exercises[0].alternates).toBeUndefined();
  });
});

test('each place in a workout has its own last time, even for the same exercise', async () => {
  const { db } = await ready();
  const [press] = await listExercises(db);
  const plan = workout('Circuit', [item(press, 1, [3, 5]), item(press, 1, [12, 15])]);
  const [heavy, light] = plan.groups.map((g) => g.exercises[0]);
  const other = workout('Halves', [item(press, 1, [8, 10])]);
  await saveWorkout(db, plan);
  await saveWorkout(db, other);
  await saveSession(
    db,
    finished(plan, '2026-03-02', [
      [press, [loggedSet(80, 5)], heavy],
      [press, [loggedSet(45, 15)], light],
    ]),
  );
  await saveSession(db, finished(other, '2026-03-04', [[press, [loggedSet(60, 9)], other.groups[0].exercises[0]]]));
  const last = await lastSets(db, slotsOf(plan));
  expect(last.get(heavy.id)).toMatchObject({ same: true, sets: [{ weight: 80, reps: 5 }] });
  expect(last.get(light.id)).toMatchObject({ same: true, sets: [{ weight: 45, reps: 15 }] });
  // A workout that is new borrows from the latest one, and says so.
  const [slot] = slotsOf(workout('New', [item(press, 1, [8, 10])]));
  expect((await lastSets(db, [slot])).get(slot.key)).toMatchObject({ same: false, sets: [{ weight: 60 }] });
});

test('ticking a set writes that set, not the whole workout', async () => {
  const { db } = await ready();
  const [a, b] = await listExercises(db);
  const plan = workout('Circuit', [item(a, 5, [8, 10]), item(b, 5, [8, 10])]);
  const exercises = new Map([a, b].map((e) => [e.id, e]));
  const before = buildSession(plan, exercises, new Map(), { unit: 'lb', restSeconds: 90 }, newId);
  await saveSession(db, before);
  const writes: string[] = [];
  const counted: Db = { ...db, runAsync: (sql, params) => (writes.push(sql), db.runAsync(sql, params)) };
  const [first] = before.exercises;
  const after = completeSet(before, first.id, first.sets[0].id, 90);
  await saveSession(counted, after, before);
  expect(writes.length).toBeLessThanOrEqual(3);
  expect(await getActiveSession(db)).toEqual(after);
});

test('an update repairs exercises that an import made timed, and leaves real timed ones', async () => {
  const { db, sqlite } = memoryDb();
  const repair = MIGRATIONS.findIndex((m) => m.includes("SET metric_type = 'weight_reps'"));
  await migrate(db, MIGRATIONS.slice(0, repair));
  await seedLibrary(db, library as Library);
  const [press] = await listExercises(db);
  const mine = (id: string, name: string) => ({
    ...press,
    id,
    name,
    metricType: 'duration' as const,
    isCustom: true,
    sourceId: null,
  });
  const [sled, hang] = [mine('own-1', 'Zigzag Sled Heave'), mine('own-2', 'Towel Hang')];
  await saveExercise(db, sled);
  await saveExercise(db, hang);
  await saveSession(
    db,
    finished(null, '2026-03-02', [
      [sled, [loggedSet(50, 8)]],
      [hang, [{ ...loggedSet(0, 0), weight: null, unit: null, reps: null, seconds: 40 }]],
    ]),
  );
  const history = await listSessions(db);
  const old = await exportBackup(db);
  await migrate(db);
  const type = (id: string) => sqlite.prepare('SELECT metric_type AS t FROM exercises WHERE id = ?').get(id).t;
  expect([type('own-1'), type('own-2')]).toEqual(['weight_reps', 'duration']);
  expect(await listSessions(db)).toEqual(history);
  // Restoring a backup from before the update does not bring the fault back.
  await restoreBackup(db, old);
  expect([type('own-1'), type('own-2')]).toEqual(['weight_reps', 'duration']);
});

describe('incomplete backups', () => {
  test('the list of what each version holds matches the migrations', async () => {
    const { db, sqlite } = memoryDb();
    const tables = () =>
      sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
        .all()
        .map((t: { name: string }) => t.name);
    const seen = new Set<string>();
    for (let version = 1; version <= MIGRATIONS.length; version++) {
      await migrate(db, MIGRATIONS.slice(0, version));
      const added = tables().filter((t: string) => !seen.has(t));
      added.forEach((t: string) => seen.add(t));
      expect([version, [...added].sort()]).toEqual([
        version,
        SINCE.filter(([v]) => v === version)
          .flatMap(([, names]) => [...names])
          .sort(),
      ]);
    }
  });
  test('a table that should be there is asked for, and one that is newer is not', async () => {
    const { db } = await ready();
    const full = await exportBackup(db);
    const without = (name: string, schema = full.schema) => {
      const { [name]: _, ...tables } = full.tables;
      return () => parseBackup(JSON.stringify({ ...full, schema, tables }));
    };
    expect(without('session_sets')).toThrow('not complete');
    expect(without('meals')).toThrow('not complete');
    expect(without('meals', 3)).not.toThrow();
    expect(() => parseBackup(JSON.stringify({ ...full, tables: { ...full.tables, exercises: [] } }))).toThrow(
      'not complete',
    );
  });
});

test('a workout that was thrown away, and a set that was removed, count for nothing', async () => {
  const { db } = await ready();
  const [press] = await listExercises(db);
  const plan = workout('Push', [item(press, 1, [5, 5])]);
  const [planned] = plan.groups[0].exercises;
  await saveWorkout(db, plan);
  const kept = finished(plan, '2026-03-02', [[press, [loggedSet(50, 5), loggedSet(90, 5)], planned]]);
  await saveSession(db, kept);
  const [entry] = kept.exercises;
  await saveSession(db, { ...kept, exercises: [{ ...entry, sets: entry.sets.slice(0, 1) }] });
  await saveSession(db, {
    ...finished(plan, '2026-03-04', [[press, [loggedSet(120, 5)], planned]]),
    status: 'discarded',
  });
  expect((await lastSets(db, slotsOf(plan))).get(planned.id)?.sets.map((s) => s.weight)).toEqual([50]);
  // 50 lb is 22.68 kg, and Epley gives 22.68 * (1 + 5 / 30).
  expect(await bestOneRepMax(db, press.id)).toBeCloseTo(26.46, 1);
});

test('a library update that brings the name of your own exercise leaves yours and its history alone', async () => {
  const { db } = memoryDb();
  await migrate(db);
  const added = ['custom:neutral-grip-pull-up', 'custom:db-romanian-deadlift', 'custom:half-kneeling-landmine-press'];
  const { exercises } = library as Library;
  const before = { version: 'before', exercises: exercises.filter((e) => !added.includes(e.key)) };
  expect(before.exercises).toHaveLength(exercises.length - 3);
  await seedLibrary(db, before);
  const [any] = await listExercises(db);
  const mine = { ...any, id: 'own-1', name: 'Half-kneeling landmine press', isCustom: true, sourceId: null };
  await saveExercise(db, mine);
  const plan = workout('Invented day', [item(mine, 3, [6, 9])]);
  await saveWorkout(db, plan);
  await saveSession(db, finished(plan, '2026-03-02', [[mine, [loggedSet(35, 9), loggedSet(40, 6)]]]));
  const read = async () => ({
    mine: (await listExercises(db)).find((e) => e.id === 'own-1'),
    workouts: await listWorkouts(db),
    sessions: await listSessions(db),
  });
  const kept = await read();
  expect(kept.mine).toBeTruthy();
  expect(kept.sessions[0].exercises[0].sets).toHaveLength(2);
  const backup = await exportBackup(db);

  await seedLibrary(db, library as Library);
  expect(await read()).toEqual(kept);

  // The app fills the library in again after a restore.
  await restoreBackup(db, backup);
  await seedLibrary(db, library as Library);
  expect(await read()).toEqual(kept);

  // Importing the same name again carries on with yours.
  expect(matchExercise('Half-kneeling landmine press', await listExercises(db)).exercise?.id).toBe('own-1');
  const named = (await listExercises(db)).filter((e) => e.name === 'Half-kneeling landmine press');
  expect(named.map((e) => e.isCustom).sort()).toEqual([false, true]);
});
