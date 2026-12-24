/** @jest-environment node */
import { TABLES, exportBackup, parseBackup, restoreBackup, type Backup } from '@/db/backup';
import { MIGRATIONS, migrate } from '@/db/migrations';

import { openDb } from './support/db';
import { dump, fill, tablesOf } from './support/rows';

const full = async (before?: (n: number, sql: string) => void, v = MIGRATIONS.length) => {
  const made = openDb(':memory:', before);
  await migrate(made.db, MIGRATIONS.slice(0, v));
  fill(made.sqlite);
  return made;
};
const text = async () => JSON.stringify(await exportBackup((await full()).db));

it('covers every table in the database', async () => {
  expect([...TABLES].sort()).toEqual(tablesOf((await full()).sqlite).sort());
});

it('brings back every value of every column, after a trip through JSON', async () => {
  const { sqlite } = await full();
  const fresh = openDb();
  await migrate(fresh.db);
  await restoreBackup(fresh.db, parseBackup(await text()));
  expect(dump(fresh.sqlite)).toEqual(dump(sqlite));
});

/** What an old build's export looked like: the tables and columns of its own schema. */
it.each(MIGRATIONS.map((_, i) => i + 1))(
  'a backup from schema %i restores to what an upgrade would give',
  async (v) => {
    const old = await full(undefined, v);
    const backup: Backup = {
      app: 'workout-app',
      schema: v,
      exportedAt: '2026-01-01T00:00:00.000Z',
      tables: dump(old.sqlite),
    };
    const target = await full();
    await restoreBackup(target.db, parseBackup(JSON.stringify(backup)));
    await migrate(old.db);
    expect(dump(target.sqlite)).toEqual(dump(old.sqlite));
  },
);

it('a restore that fails at any statement changes nothing', async () => {
  let stop = Infinity;
  let base = 0;
  let seen = 0;
  const { db, sqlite } = await full((n) => {
    seen = n;
    if (n - base === stop) throw new Error('disk full');
  });
  const before = JSON.stringify(dump(sqlite));
  const backup = parseBackup(await text());
  const total = TABLES.length * 3;
  for (stop = 1; stop <= total; stop++) {
    base = seen;
    await expect(restoreBackup(db, backup)).rejects.toThrow('disk full');
    expect(JSON.stringify(dump(sqlite))).toBe(before);
  }
});

const damage: [string, (b: any) => any][] = [
  ['no tables', (b) => ({ ...b, tables: {} })],
  ['tables is null', (b) => ({ ...b, tables: null })],
  ['tables is a list', (b) => ({ ...b, tables: [] })],
  ['schema missing', ({ schema: _s, ...b }) => b],
  ['a table missing (session_sets)', (b) => (delete b.tables.session_sets, b)],
  ['settings missing', (b) => (delete b.tables.settings, b)],
  ['a parent table missing (sessions)', (b) => (delete b.tables.sessions, b)],
  [
    'no exercises, but a library version',
    (b) => ({ ...b, tables: { ...Object.fromEntries(TABLES.map((t) => [t, []])), settings: b.tables.settings } }),
  ],
  ['a row that is null', (b) => (b.tables.meals.push(null), b)],
  ['a row with a missing required column', (b) => (delete b.tables.session_sets[0].set_type, b)],
  ['a row with an object for a value', (b) => ((b.tables.session_sets[0].reps = { a: 1 }), b)],
];
describe.each(damage)('a damaged backup: %s', (_, break_) => {
  it('is refused, and what was there stays', async () => {
    const { db, sqlite } = await full();
    const before = dump(sqlite);
    const attempt = async () => restoreBackup(db, parseBackup(JSON.stringify(break_(JSON.parse(await text())))));
    await expect(attempt()).rejects.toThrow();
    expect(dump(sqlite)).toEqual(before);
  });
});

it('a file cut off anywhere is refused', async () => {
  const whole = await text();
  for (let i = 0; i < whole.length; i += 211) expect(() => parseBackup(whole.slice(0, i))).toThrow();
});

it('column names in the file never reach SQL', async () => {
  const { db, sqlite } = await full();
  const b = JSON.parse(await text());
  b.tables.meals[0]['id) VALUES (1); DROP TABLE sessions; --'] = 1;
  await restoreBackup(db, parseBackup(JSON.stringify(b)));
  expect(tablesOf(sqlite)).toContain('sessions');
});
