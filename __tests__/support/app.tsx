// Opens the real app, with its real routes and database code, for the screen tests. Only the phone itself is stood in
// for: SQLite is Node's, and a few device features are mocked in jest.setup.js.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ActionSheetIOS } from 'react-native';
import { renderRouter } from 'expo-router/testing-library';

import library from '@/data/library.json';
import { listExercises } from '@/db/exercises';
import { migrate } from '@/db/migrations';
import { seedLibrary, type Library } from '@/db/seed';
import type { Db } from '@/db/types';
import type { Exercise } from '@/domain/types';

import { openDb } from './db';

// The router's test helper fakes the clock, so waiting has to go around it.
const realImmediate: typeof setImmediate = require('node:timers').setImmediate;

/** The database the next app that is opened will use. */
export let db: Db;

// Filling the library takes a while, so it is done once per test file and copied from there.
const dir = mkdtempSync(join(tmpdir(), 'workout-'));
afterAll(() => rmSync(dir, { recursive: true }));
let seeded: string | undefined;
let copies = 0;

export async function freshDb() {
  if (!seeded) {
    const first = openDb();
    await migrate(first.db);
    await seedLibrary(first.db, library as Library);
    seeded = join(dir, 'seeded.db');
    first.sqlite.exec(`VACUUM INTO '${seeded}'`);
    first.sqlite.close();
  }
  const copy = `${seeded}-${++copies}`;
  copyFileSync(seeded, copy);
  db = openDb(copy).db;
  await migrate(db);
  const all = await listExercises(db);
  return (name: string): Exercise => {
    const found = all.find((e) => e.name === name);
    if (!found) throw new Error(`No exercise called ${name}`);
    return found;
  };
}

/** Lets queued reads and writes finish and draws what they changed. */
export const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i++) await new Promise<void>((r) => realImmediate(() => r()));
  });

export async function openApp(url: string) {
  await renderRouter('./src/app', { initialUrl: url });
  await settle();
  return screen;
}

type Node = ReturnType<typeof screen.getByText>;

/**
 * Taps the way a finger does on iPhone: every view above the button sees the touch first, and a text field that is
 * open stays open. A plain press event would skip the first part, and a browser would close the field.
 */
export async function touch(node: Node) {
  const above: Node[] = [];
  for (let n: Node | null = node; n; n = n.parent) above.unshift(n);
  await act(async () => above.forEach((n) => n.props.onStartShouldSetResponderCapture?.({ nativeEvent: {} })));
  await fireEvent.press(node);
  await settle();
}

/** Opens the menu behind a button and picks a row from it. Returns all the rows. */
export async function pick(button: Node, label: string) {
  const sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation(() => {});
  await touch(button);
  const [{ options }, choose] = sheet.mock.calls.at(-1)!;
  sheet.mockRestore();
  const at = options.indexOf(label);
  if (at < 0) throw new Error(`No "${label}" in ${options.join(', ')}`);
  await act(async () => choose(at));
  await settle();
  return options;
}
