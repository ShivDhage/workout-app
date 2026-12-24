// Screens read through useQuery and write through useWrite. A write reruns only the queries that read what it changed.
import { openDatabaseAsync, useSQLiteContext } from 'expo-sqlite';
import { createContext, use, useCallback, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { Db } from '@/db/types';

export const DATABASE = 'workout.db';
/** For when the app itself could not start. Everything else goes through the store. */
export const openDatabase = async () => (await openDatabaseAsync(DATABASE)) as unknown as Db;

/** What a write reached. `live` is a change to the workout being logged, which history and charts do not show. */
export type Reach = 'live' | undefined;
type Query = (db: Db) => Promise<unknown>;
type Entry = {
  query: Query;
  /** Tables the last run read. Null until it has run. */
  reads: Set<string> | null;
  /** Follows the workout being logged. */
  live: boolean;
  value: unknown;
  running: boolean;
  again: boolean;
  listeners: Set<() => void>;
};

const SESSION_TABLES = new Set(['sessions', 'session_exercises', 'session_sets']);
const WRITES = /^\s*(?:insert\s+(?:or\s+\w+\s+)?into|update|delete\s+from)\s+(\w+)/i;
const READS = /\b(?:from|join)\s+(\w+)/gi;

/** The same database, noting which tables are read and changed. */
function watched(db: Db, read: (table: string) => void, changed: (table: string) => void): Db {
  const note = (sql: string) => {
    for (const [, table] of sql.matchAll(READS)) read(table);
  };
  return {
    execAsync: (sql) => db.execAsync(sql),
    withTransactionAsync: (task) => db.withTransactionAsync(task),
    getAllAsync: (sql, params) => (note(sql), db.getAllAsync(sql, params)),
    getFirstAsync: (sql, params) => (note(sql), db.getFirstAsync(sql, params)),
    async runAsync(sql, params) {
      const result = await db.runAsync(sql, params);
      const table = sql.match(WRITES)?.[1];
      // An upsert of a row that is already the same changes nothing.
      if (table && (result as { changes?: number } | null)?.changes !== 0) changed(table);
      return result;
    },
  };
}

export function createStore(db: Db) {
  const entries = new Map<string, Entry>();
  // withTransactionAsync is not exclusive, so writes must not overlap.
  let queue: Promise<unknown> = Promise.resolve();

  function run(key: string, entry: Entry) {
    if (entry.running) {
      entry.again = true;
      return;
    }
    entry.running = true;
    entry.again = false;
    const reads = new Set<string>();
    // Waiting on the write queue means a read never sees half a transaction.
    queue
      .then(() =>
        entry.query(
          watched(
            db,
            (t) => reads.add(t),
            () => {},
          ),
        ),
      )
      .then((value) => {
        entry.value = value;
        entry.listeners.forEach((l) => l());
      })
      .catch((error) => console.error('Could not read', error))
      .finally(() => {
        entry.running = false;
        entry.reads = reads;
        // Something it reads changed meanwhile.
        if (entry.again && entries.get(key) === entry) run(key, entry);
      });
  }

  return {
    db,
    /** `quiet` skips the rerun, for frequent saves that no screen reads. */
    write(task: (db: Db) => Promise<Reach | void>, quiet = false): Promise<void> {
      const changed = new Set<string>();
      let reach: Reach | void;
      const done = queue
        .then(async () => {
          reach = await task(
            watched(
              db,
              () => {},
              (t) => changed.add(t),
            ),
          );
        })
        .finally(() => {
          if (quiet) return;
          for (const [key, entry] of entries) {
            const hit =
              entry.reads === null ||
              [...changed].some(
                (t) => entry.reads!.has(t) && (reach !== 'live' || entry.live || !SESSION_TABLES.has(t)),
              );
            if (hit && changed.size > 0) run(key, entry);
          }
        });
      queue = done.catch((error) => console.error('Could not save', error));
      return done;
    },
    peek: (key: string) => entries.get(key)?.value,
    /** Keeps a query's answer up to date while anyone listens. Everyone who asks the same shares one read. */
    watch(key: string, query: Query, live: boolean, listener: () => void) {
      let entry = entries.get(key);
      if (!entry) {
        entry = {
          query,
          reads: null,
          live,
          value: undefined,
          running: false,
          again: false,
          listeners: new Set(),
        };
        entries.set(key, entry);
        run(key, entry);
      }
      const mine = entry;
      mine.listeners.add(listener);
      return () => {
        mine.listeners.delete(listener);
        if (mine.listeners.size === 0 && entries.get(key) === mine) entries.delete(key);
      };
    },
  };
}

type Store = ReturnType<typeof createStore>;
const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext() as unknown as Db;
  const [store] = useState(() => createStore(db));
  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('StoreProvider is missing');
  return store;
}

/**
 * Reruns when a table it reads is written. `key` must change when the query's inputs do. `live` also follows the
 * workout being logged, which changes with every tap.
 */
export function useQuery<T>(key: string, query: (db: Db) => Promise<T>, live = false): T | undefined {
  const store = useStore();
  const subscribe = useCallback(
    (listener: () => void) => store.watch(key, query, live, listener),
    // The key stands in for the query, which is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, key, live],
  );
  const read = () => store.peek(key) as T | undefined;
  return useSyncExternalStore(subscribe, read, read);
}
