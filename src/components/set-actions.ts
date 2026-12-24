import { randomUUID } from 'expo-crypto';

import { completeSet, mapExercise, roundTo, type Session, type SessionSet } from '@/domain/session';
import { defaultStep } from '@/domain/units';
import type { useToast } from '@/ui/overlays';

import type { SetActions } from './set-table';

/** The set edits for one exercise, shared by the live workout and history. */
export function setActions(
  itemId: string,
  update: (change: (s: Session) => Session) => void,
  toast: ReturnType<typeof useToast>,
  defaultRest: number | null,
): SetActions {
  const patchSets = (change: (sets: SessionSet[]) => SessionSet[]) =>
    update((s) => mapExercise(s, itemId, (e) => ({ ...e, sets: change(e.sets) })));
  return {
    patch: (setId, change) => patchSets((sets) => sets.map((s) => (s.id === setId ? change(s) : s))),
    toggle: (set) => {
      if (set.completedAt) patchSets((sets) => sets.map((s) => (s.id === set.id ? { ...s, completedAt: null } : s)));
      else if (defaultRest == null)
        patchSets((sets) => sets.map((s) => (s.id === set.id ? { ...s, completedAt: new Date().toISOString() } : s)));
      else update((s) => completeSet(s, itemId, set.id, defaultRest));
    },
    duplicate: (set) => {
      const copy = { ...set, id: randomUUID(), completedAt: null };
      patchSets((sets) => sets.flatMap((s) => (s.id === set.id ? [s, copy] : [s])));
      toast({ message: 'Duplicated set', undo: () => patchSets((sets) => sets.filter((s) => s.id !== copy.id)) });
    },
    dropAfter: (set) => {
      const unit = set.unit ?? 'lb';
      const copy: SessionSet = {
        ...set,
        id: randomUUID(),
        setType: 'drop',
        weight: set.weight == null ? null : roundTo(set.weight * 0.8, defaultStep(unit)),
        rpe: null,
        completedAt: null,
      };
      patchSets((sets) => sets.flatMap((s) => (s.id === set.id ? [s, copy] : [s])));
    },
    remove: (set) => {
      let at = 0;
      patchSets((sets) => {
        at = Math.max(
          0,
          sets.findIndex((s) => s.id === set.id),
        );
        return sets.filter((s) => s.id !== set.id);
      });
      toast({
        message: 'Deleted set',
        undo: () => patchSets((sets) => [...sets.slice(0, at), set, ...sets.slice(at)]),
      });
    },
  };
}
