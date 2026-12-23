// The repeating week, plus one-off changes. Changing the plan never rewrites the past.
import { addDays, weekday, type DateKey } from './dates';
import type { NewId } from './types';

export type Rule = {
  id: string;
  weekday: number;
  workoutId: string;
  sortOrder: number;
  startsOn: DateKey;
  endsOn: DateKey | null;
};
export type Override = {
  id: string;
  date: DateKey;
  workoutId: string;
  action: 'add' | 'skip' | 'move';
  movedTo: DateKey | null;
};
export type Schedule = { rules: Rule[]; overrides: Override[] };
export type DayStatus = 'done' | 'planned' | 'missed' | 'rest';

export function plannedOn(date: DateKey, { rules, overrides }: Schedule): string[] {
  const ids = rules
    .filter((r) => r.weekday === weekday(date) && r.startsOn <= date && (r.endsOn === null || date <= r.endsOn))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) => r.workoutId);
  const gone = new Set(overrides.filter((o) => o.date === date && o.action !== 'add').map((o) => o.workoutId));
  const out = ids.filter((id) => !gone.has(id));
  for (const o of overrides) {
    const here = (o.action === 'add' && o.date === date) || (o.action === 'move' && o.movedTo === date);
    if (here && !out.includes(o.workoutId)) out.push(o.workoutId);
  }
  return out;
}

export function dayStatus(date: DateKey, today: DateKey, planned: string[], trained: Set<DateKey>): DayStatus {
  if (trained.has(date)) return 'done';
  if (planned.length === 0) return 'rest';
  return date < today ? 'missed' : 'planned';
}

export function nextPlanned(after: DateKey, schedule: Schedule): { date: DateKey; workoutIds: string[] } | null {
  for (let i = 1; i <= 28; i++) {
    const date = addDays(after, i);
    const workoutIds = plannedOn(date, schedule);
    if (workoutIds.length) return { date, workoutIds };
  }
  return null;
}

/** The workouts that repeat on a weekday from `today` onward. */
export function weekdayWorkouts(rules: Rule[], day: number, today: DateKey): string[] {
  return rules
    .filter((r) => r.weekday === day && r.startsOn <= today && (r.endsOn === null || today <= r.endsOn))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) => r.workoutId);
}

/** Ends the old rules yesterday and starts new ones today, so past weeks keep their plan. */
export function setWeekday(rules: Rule[], day: number, workoutIds: string[], today: DateKey, newId: NewId): Rule[] {
  const kept = rules.flatMap((r) => {
    const current = r.weekday === day && (r.endsOn === null || r.endsOn >= today);
    if (!current || (workoutIds.includes(r.workoutId) && r.endsOn === null)) return [r];
    return r.startsOn < today ? [{ ...r, endsOn: addDays(today, -1) }] : [];
  });
  const open = new Set(kept.filter((r) => r.weekday === day && r.endsOn === null).map((r) => r.workoutId));
  const added = workoutIds
    .filter((id) => !open.has(id))
    .map((workoutId): Rule => ({
      id: newId(),
      weekday: day,
      workoutId,
      sortOrder: workoutIds.indexOf(workoutId),
      startsOn: today,
      endsOn: null,
    }));
  return [...kept, ...added];
}

const find = (overrides: Override[], test: (o: Override) => boolean) => overrides.find(test);
const without = (overrides: Override[], gone: Override) => overrides.filter((o) => o !== gone);

export function addToDay(overrides: Override[], date: DateKey, workoutId: string, newId: NewId): Override[] {
  const removed = find(overrides, (o) => o.date === date && o.workoutId === workoutId && o.action !== 'add');
  if (removed) return without(overrides, removed);
  if (find(overrides, (o) => o.date === date && o.workoutId === workoutId)) return overrides;
  return [...overrides, { id: newId(), date, workoutId, action: 'add', movedTo: null }];
}

export function skipOnDay(overrides: Override[], date: DateKey, workoutId: string, newId: NewId): Override[] {
  const added = find(overrides, (o) => o.action === 'add' && o.date === date && o.workoutId === workoutId);
  if (added) return without(overrides, added);
  const movedIn = find(overrides, (o) => o.action === 'move' && o.movedTo === date && o.workoutId === workoutId);
  if (movedIn) return overrides.map((o) => (o === movedIn ? { ...o, action: 'skip', movedTo: null } : o));
  return [...overrides, { id: newId(), date, workoutId, action: 'skip', movedTo: null }];
}

export function moveDay(
  overrides: Override[],
  from: DateKey,
  to: DateKey,
  workoutId: string,
  newId: NewId,
): Override[] {
  if (from === to) return overrides;
  const added = find(overrides, (o) => o.action === 'add' && o.date === from && o.workoutId === workoutId);
  if (added) return addToDay(without(overrides, added), to, workoutId, newId);
  const movedIn = find(overrides, (o) => o.action === 'move' && o.movedTo === from && o.workoutId === workoutId);
  if (movedIn) {
    return movedIn.date === to
      ? without(overrides, movedIn)
      : overrides.map((o) => (o === movedIn ? { ...o, movedTo: to } : o));
  }
  return [...overrides, { id: newId(), date: from, workoutId, action: 'move', movedTo: to }];
}
