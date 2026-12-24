// Screens read through useQuery and write through useWrite. A write reruns the queries.
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import type { Db } from '@/db/types';

type Store = {
  db: Db;
  version: number;
  /** `quiet` skips the rerun, for frequent saves that no screen reads. */
  write: (task: (db: Db) => Promise<void>, quiet?: boolean) => Promise<void>;
};
const StoreContext = createContext<Store | null>(null);

// withTransactionAsync is not exclusive, so writes must not overlap.
let queue: Promise<unknown> = Promise.resolve();

export function StoreProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext() as unknown as Db;
  const [version, setVersion] = useState(0);
  const write = (task: (db: Db) => Promise<void>, quiet = false) => {
    const run = queue
      .then(() => task(db))
      .then(() => {
        if (!quiet) setVersion((v) => v + 1);
      });
    queue = run.catch((error) => console.error('Could not save', error));
    return run;
  };
  return <StoreContext value={{ db, version, write }}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('StoreProvider is missing');
  return store;
}

/** Reruns when anything is written. `key` must change when the query's inputs do. */
export function useQuery<T>(key: string, query: (db: Db) => Promise<T>): T | undefined {
  const { db, version } = useStore();
  const [result, setResult] = useState<{ key: string; value: T }>();
  useEffect(() => {
    let live = true;
    // Waiting on the write queue means a read never sees half a transaction.
    queue
      .then(() => query(db))
      .then((value) => live && setResult({ key, value }))
      .catch((error) => console.error('Could not read', error));
    return () => {
      live = false;
    };
    // The key stands in for the query, which is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, version, key]);
  return result?.key === key ? result.value : undefined;
}
