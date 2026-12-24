import type { Tables } from '@/domain/diary';
import { listEntries, saveEntry, setEntryDeleted, type DiaryTable } from '@/db/diary';
import { useToast } from '@/ui/overlays';

import { copyActivity, copyWeight } from './health';
import { useQuery, useStore } from './store';

/** `since` limits dated entries to that day and later. */
export function useEntries<T extends DiaryTable>(table: T, since?: string): Tables[T][] | undefined {
  return useQuery(`${table}:${since ?? ''}`, (db) => listEntries(db, table, since));
}

export function useDiary() {
  const { db, write } = useStore();
  const toast = useToast();
  return {
    save<T extends DiaryTable>(table: T, ...entries: Tables[T][]) {
      return write(async (db) => {
        for (const entry of entries) await saveEntry(db, table, entry);
      });
    },
    /** Saves something just done or measured, with a copy for Apple Health when it is connected. */
    async log<T extends 'activities' | 'body_metrics'>(table: T, entry: Tables[T]) {
      await write((d) => saveEntry(d, table, entry));
      if (table === 'activities') copyActivity(db, entry as Tables['activities']);
      else copyWeight(db, entry as Tables['body_metrics']);
    },
    /** Deletes with an undo. */
    remove(table: DiaryTable, id: string, message: string) {
      write((db) => setEntryDeleted(db, table, id, true));
      toast({ message, undo: () => write((db) => setEntryDeleted(db, table, id, false)) });
    },
  };
}
