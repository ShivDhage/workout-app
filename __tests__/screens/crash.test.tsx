import { parseBackup, restoreBackup } from '@/db/backup';
import { MIGRATIONS } from '@/db/migrations';
import { listSessions, saveSession } from '@/db/sessions';

import { db, freshDb, openApp, settle, touch } from '../support/app';
import { finished, loggedSet } from '../support/build';

jest.setTimeout(60_000);
const mockShared: string[] = [];
let mockDiskFull = false;
jest.mock('@/platform/documents', () => ({
  shareText: async (_name: string, text: string) => {
    if (mockDiskFull) throw new Error('no space left');
    mockShared.push(text);
  },
  lastSafetyCopy: async () => null,
}));

let errors: jest.SpyInstance;
beforeEach(() => {
  mockShared.length = 0;
  errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function logged() {
  const find = await freshDb();
  await saveSession(db, finished(null, '2026-02-02', [[find('Dumbbell Floor Press'), [loggedSet(40, 10)]]]));
}

test('data from a newer version is left alone, and can still be saved', async () => {
  await logged();
  await db.execAsync(`CREATE TABLE later (id TEXT); PRAGMA user_version = ${MIGRATIONS.length + 1}`);
  const screen = await openApp('/');
  expect(screen.getByText('Update the app to open your data')).toBeTruthy();
  mockDiskFull = true;
  await touch(screen.getByText('Save a backup'));
  expect(screen.getByText(/Free some space/)).toBeTruthy();
  mockDiskFull = false;
  await touch(screen.getByText('Save a backup'));
  const backup = JSON.parse(mockShared[0]);
  expect(backup.schema).toBe(MIGRATIONS.length + 1);
  expect(backup.tables.later).toEqual([]);
  expect(backup.tables.sessions).toHaveLength(1);
});

test('an update that fails says so, gives a backup that can be restored, and can be tried again', async () => {
  await logged();
  await db.execAsync(`PRAGMA user_version = ${MIGRATIONS.length - 1}`);
  const exec = db.execAsync;
  db.execAsync = async (sql) => {
    if (sql === MIGRATIONS.at(-1)) throw new Error('disk full');
    return exec(sql);
  };
  const screen = await openApp('/');
  expect(screen.getByText('Something went wrong')).toBeTruthy();
  expect(screen.getByText('disk full')).toBeTruthy();
  await touch(screen.getByText('Save a backup'));

  db.execAsync = exec;
  await touch(screen.getByText('Try again'));
  await settle();
  expect(screen.queryByText('Something went wrong')).toBeNull();
  expect(screen.getAllByText('Today')).not.toHaveLength(0);

  await db.runAsync('DELETE FROM session_sets', []);
  await restoreBackup(db, parseBackup(mockShared[0]));
  expect((await listSessions(db))[0].exercises[0].sets).toHaveLength(1);
  expect(errors).toHaveBeenCalled(); // React reports what the error screen caught.
});
