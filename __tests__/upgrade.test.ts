/** @jest-environment node */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { MIGRATIONS, migrate } from '@/db/migrations';

import { openDb } from './support/db';
import { dump, fill, schemaOf } from './support/rows';

const versions = MIGRATIONS.map((_, i) => i + 1);
const at = async (v: number, path?: string) => {
  const made = openDb(path);
  await migrate(made.db, MIGRATIONS.slice(0, v));
  fill(made.sqlite);
  return made;
};
const version = (sqlite: any) => sqlite.prepare('PRAGMA user_version').get().user_version;

describe.each(versions)('upgrading a full database from version %i', (v) => {
  it('keeps every row and value, and ends with the same schema as a new install', async () => {
    const { db, sqlite } = await at(v);
    const before = dump(sqlite);
    await migrate(db);
    const after = dump(sqlite);
    for (const [table, rows] of Object.entries(before)) {
      expect(after[table]).toHaveLength(rows.length);
      rows.forEach((row, i) => expect(after[table][i]).toMatchObject(row));
    }
    const fresh = openDb();
    await migrate(fresh.db);
    expect(schemaOf(sqlite)).toEqual(schemaOf(fresh.sqlite));
    expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    expect(sqlite.prepare('PRAGMA integrity_check').get().integrity_check).toBe('ok');
  });
});

it('a migration that fails halfway changes nothing, and the next launch can finish', async () => {
  const { db, sqlite } = await at(MIGRATIONS.length);
  const before = JSON.stringify([dump(sqlite), schemaOf(sqlite)]);
  const bad = `ALTER TABLE sessions ADD COLUMN x TEXT; UPDATE session_sets SET reps = 0; SELECT * FROM missing_table;`;
  await expect(migrate(db, [...MIGRATIONS, bad])).rejects.toThrow();
  expect(version(sqlite)).toBe(MIGRATIONS.length);
  expect(JSON.stringify([dump(sqlite), schemaOf(sqlite)])).toBe(before);
  await migrate(db, [...MIGRATIONS, 'ALTER TABLE sessions ADD COLUMN x TEXT']);
  expect(version(sqlite)).toBe(MIGRATIONS.length + 1);
});

it('the app killed during any upgrade step leaves the database at the old or the new version', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'upgrade-'));
  for (let stop = 1; stop < 2 * MIGRATIONS.length; stop++) {
    const path = join(dir, `${stop}.db`);
    const first = await at(1, path);
    const rows = JSON.stringify(dump(first.sqlite).planned_sets.map((r) => r.id));
    first.sqlite.close();
    const dying = openDb(path, (n) => {
      if (n === stop) throw new Error('killed');
    });
    await migrate(dying.db).catch(() => {});
    dying.sqlite.close();
    const next = openDb(path);
    await migrate(next.db);
    expect(version(next.sqlite)).toBe(MIGRATIONS.length);
    expect(JSON.stringify(dump(next.sqlite).planned_sets.map((r) => r.id))).toBe(rows);
    next.sqlite.close();
  }
  rmSync(dir, { recursive: true });
});

it('refuses to open a database made by a newer version of the app', async () => {
  const { db } = await at(MIGRATIONS.length);
  await migrate(db, [...MIGRATIONS, `ALTER TABLE sessions ADD COLUMN x TEXT`]);
  await expect(migrate(db)).rejects.toThrow(/newer/i);
});
