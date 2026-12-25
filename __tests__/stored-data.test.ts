/** @jest-environment node */
// Rules every stored row must follow, checked on rows written by the real functions.
import { createHash } from 'node:crypto';

import library from '@/data/library.json';
import { exportBackup } from '@/db/backup';
import { listExercises } from '@/db/exercises';
import { MIGRATIONS, migrate } from '@/db/migrations';
import { seedLibrary, type Library } from '@/db/seed';
import { saveSession } from '@/db/sessions';
import { saveWorkout } from '@/db/workouts';
import { sampleWorkout } from '@/domain/sample';
import { buildSession } from '@/domain/session';

import lock from './data.lock.json';
import { openDb } from './support/db';
import { schemaOf, tablesOf } from './support/rows';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INSTANT = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

describe('data.lock.json (run `npm run data:lock` after ADDING a migration or exercise)', () => {
  it('released migrations are untouched, and new ones are recorded', () => {
    expect(MIGRATIONS.map(hash)).toEqual(lock.migrations);
  });
  it('no library id changed or vanished', () => {
    const now = Object.fromEntries(library.exercises.map((e) => [e.key, [e.id, e.mediaId]]));
    expect(now).toMatchObject(lock.library);
    expect(Object.keys(now).filter((k) => !(k in lock.library))).toEqual([]);
  });
  it('library ids are unique', () => {
    const ids = library.exercises.flatMap((e) => [e.id, e.mediaId]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => UUID.test(id))).toBe(true);
  });
});

it('every table has id, created_at, updated_at and a nullable deleted_at', async () => {
  const { db, sqlite } = openDb();
  await migrate(db);
  const schema = schemaOf(sqlite);
  const wrong = tablesOf(sqlite).filter((t) => {
    const c = Object.fromEntries(schema[t].columns.map((x: any) => [x.name, x]));
    return !(c.id && c.created_at?.notnull && c.updated_at?.notnull && c.deleted_at && !c.deleted_at.notnull);
  });
  expect(wrong).toEqual([]);
});

it('real rows have uuid ids, UTC instants, local dates and a weight_kg that matches what was typed', async () => {
  const { db } = openDb();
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
  const sets = session.exercises[1].sets;
  sets[0] = { ...sets[0], weight: 45, unit: 'lb', reps: 5, completedAt: new Date().toISOString() };
  sets[1] = { ...sets[1], weight: 20, unit: 'kg', reps: 5 };
  sets[2] = { ...sets[2], weight: null, unit: null };
  await saveSession(db, session);
  const { tables } = await exportBackup(db);
  const problems = Object.entries(tables).flatMap(([t, rows]) =>
    rows.flatMap((r) =>
      Object.entries(r).flatMap(([c, v]) => {
        if (v == null) return [];
        if ((c === 'id' || c.endsWith('_id')) && c !== 'source_id' && !UUID.test(String(v))) return [`${t}.${c}=${v}`];
        if (c.endsWith('_at') && !INSTANT.test(String(v))) return [`${t}.${c}=${v}`];
        if (c === 'local_date' && !/^\d{4}-\d\d-\d\d$/.test(String(v))) return [`${t}.${c}=${v}`];
        return [];
      }),
    ),
  );
  expect(problems).toEqual(['settings.id=setting-library-version']); // the one known exception
  for (const s of tables.session_sets) {
    const kg = s.weight_value == null ? null : Number(s.weight_value) * (s.weight_unit === 'lb' ? 0.45359237 : 1);
    expect(s.weight_kg).toBe(kg);
  }
});
