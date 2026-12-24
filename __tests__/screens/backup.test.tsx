import { exportBackup } from '@/db/backup';
import { listSessions, saveSession } from '@/db/sessions';

import { db, freshDb, openApp, settle, touch } from '../support/app';
import { finished, loggedSet } from '../support/build';

jest.setTimeout(60_000);

const mockFiles = { picked: '', copies: [] as string[] };
jest.mock('@/platform/documents', () => ({
  shareText: async () => {},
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
