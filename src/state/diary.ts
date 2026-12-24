import type { Tables } from '@/domain/diary';
import { listEntries, saveEntry, setEntryDeleted, type DiaryTable } from '@/db/diary';
import { useToast } from '@/ui/overlays';

import { useQuery, useStore } from './store';

/** `since` limits dated entries to that day and later. */
export function useEntries<T extends DiaryTable>(table: T, since?: string): Tables[T][] | undefined {
  return useQuery(`${table}:${since ?? ''}`, (db) => listEntries(db, table, since));
}

export function useDiary() {
  const { write } = useStore();
  const toast = useToast();
  return {
    save<T extends DiaryTable>(table: T, ...entries: Tables[T][]) {
      return write(async (db) => {
        for (const entry of entries) await saveEntry(db, table, entry);
      });
    },
    /** Deletes with an undo. */
    remove(table: DiaryTable, id: string, message: string) {
      write((db) => setEntryDeleted(db, table, id, true));
      toast({ message, undo: () => write((db) => setEntryDeleted(db, table, id, false)) });
    },
  };
}
