import { exportBackup } from '@/db/backup';
import { listSessions, saveSession } from '@/db/sessions';

import { db, freshDb, openApp, settle, touch } from '../support/app';
import { finished, loggedSet } from '../support/build';

jest.setTimeout(60_000);

const mockFiles = { picked: '', copies: [] as string[], shared: [] as string[] };
jest.mock('@/platform/documents', () => ({
  shareText: async (_name: string, text: string) => void mockFiles.shared.push(text),
  pickText: async () => mockFiles.picked,
  keepSafetyCopy: async (text: string) => void mockFiles.copies.push(text),
  lastSafetyCopy: async () => mockFiles.copies.at(-1) ?? null,
}));

test('a restore can be undone, twice in a row, and a cut-off file changes nothing', async () => {
  const find = await freshDb();
  const press = find('Dumbbell Floor Press');
  const add = (date: string) => saveSession(db, finished(null, date, [[press, [loggedSet(40, 10)]]]));
  const days = async () => (await listSessions(db)).map((s) => s.localDate).sort();
  await add('2026-02-02');
  const old = await exportBackup(db);
  await add('2026-02-04');

  const screen = await openApp('/settings/backup');
  const { sessions: _, ...rest } = old.tables;
  mockFiles.picked = JSON.stringify({ ...old, tables: rest });
  await touch(screen.getByText('Choose a backup file'));
  expect(screen.getByText(/not complete/)).toBeTruthy();
  expect(screen.queryByText('Replace my data with this backup')).toBeNull();

  mockFiles.picked = JSON.stringify(old);
  await touch(screen.getByText('Choose a backup file'));
  await touch(screen.getByText('Replace my data with this backup'));
  await settle();
  expect(await days()).toEqual(['2026-02-02']);
  await touch(screen.getByText('Undo the last restore'));
  await touch(screen.getByText('Replace my data with this backup'));
  await settle();
  expect(await days()).toEqual(['2026-02-02', '2026-02-04']);
  // Undoing kept a copy too, so it can go back the other way.
  expect(mockFiles.copies).toHaveLength(2);
});

test('a backup made while something is being saved is still whole', async () => {
  const find = await freshDb();
  await saveSession(db, finished(null, '2026-02-02', [[find('Dumbbell Floor Press'), [loggedSet(40, 10)]]]));
  mockFiles.picked = JSON.stringify(await exportBackup(db));
  const screen = await openApp('/settings/backup');
  await touch(screen.getByText('Choose a backup file'));

  // Export is tapped when the restore has just emptied some tables, and gets all the time it wants.
  const exportNow = screen.getByRole('button', { name: 'Export backup' }).props.onClick;
  const runAsync = db.runAsync;
  db.runAsync = async (sql, params) => {
    if (sql === 'DELETE FROM exercises') {
      exportNow({ nativeEvent: {}, stopPropagation: () => {} });
      for (let i = 0; i < 100; i++) await Promise.resolve();
    }
    return runAsync(sql, params);
  };
  await touch(screen.getByText('Replace my data with this backup'));
  for (let i = 0; i < 50 && mockFiles.shared.length === 0; i++) await settle();
  // Counts only: a failed comparison would print the whole backup.
  expect(mockFiles.shared.length).toBe(1);
  const { session_sets: sets } = JSON.parse(mockFiles.shared[0]).tables;
  expect(sets.length).toBe(1);
});
