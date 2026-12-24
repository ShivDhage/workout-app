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
  /** Null repeats every week. A or B repeats every other week. */
  week: WeekLetter | null;
  /** The first day of some A week, set together with `week`. */
  anchor: DateKey | null;
};
export type WeekLetter = 'A' | 'B';
export type Override = {
  id: string;
  date: DateKey;
  workoutId: string;
  action: 'add' | 'skip' | 'move';
  movedTo: DateKey | null;
};
export type Schedule = { rules: Rule[]; overrides: Override[] };
export type DayStatus = 'done' | 'planned' | 'missed' | 'rest';

const DAY = 86_400_000;

export function weekLetter(anchor: DateKey, date: DateKey): WeekLetter {
  const weeks = Math.floor((Date.parse(date) - Date.parse(anchor)) / (7 * DAY));
  return weeks % 2 === 0 ? 'A' : 'B';
}

const activeOn = (r: Rule, date: DateKey) => r.startsOn <= date && (r.endsOn === null || date <= r.endsOn);
const inWeek = (r: Rule, date: DateKey) =>
  r.week === null || r.anchor === null || weekLetter(r.anchor, date) === r.week;

/** The anchor of the alternating plan on a date, or null when every week is the same. */
export function alternatingOn(rules: Rule[], date: DateKey): DateKey | null {
  return rules.find((r) => r.week !== null && activeOn(r, date))?.anchor ?? null;
}

export function plannedOn(date: DateKey, { rules, overrides }: Schedule): string[] {
  const ids = rules
    .filter((r) => r.weekday === weekday(date) && activeOn(r, date) && inWeek(r, date))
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

/** The workouts that repeat on a weekday from `today` onward, in one of the two weeks if they alternate. */
export function weekdayWorkouts(rules: Rule[], day: number, today: DateKey, week: WeekLetter | null = null): string[] {
  return rules
    .filter((r) => r.weekday === day && r.week === week && activeOn(r, today))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) => r.workoutId);
}

/** Ends a rule yesterday, or removes it if it never applied to a past day. */
const retire = (r: Rule, today: DateKey): Rule[] => (r.startsOn < today ? [{ ...r, endsOn: addDays(today, -1) }] : []);

const isCurrent = (r: Rule, today: DateKey) => r.endsOn === null || r.endsOn >= today;

/** Ends the old rules yesterday and starts new ones today, so past weeks keep their plan. */
export function setWeekday(
  rules: Rule[],
  day: number,
  workoutIds: string[],
  today: DateKey,
  newId: NewId,
  week: WeekLetter | null = null,
  anchor: DateKey | null = null,
): Rule[] {
  const same = (r: Rule) => r.weekday === day && r.week === week;
  const kept = rules.flatMap((r) => {
    if (!same(r) || !isCurrent(r, today) || (workoutIds.includes(r.workoutId) && r.endsOn === null)) return [r];
    return retire(r, today);
  });
  const open = new Set(kept.filter((r) => same(r) && r.endsOn === null).map((r) => r.workoutId));
  const added = workoutIds
    .filter((id) => !open.has(id))
    .map((workoutId): Rule => ({
      id: newId(),
      weekday: day,
      workoutId,
      sortOrder: workoutIds.indexOf(workoutId),
      startsOn: today,
      endsOn: null,
      week,
      anchor,
    }));
  return [...kept, ...added];
}

/** Replaces each rule that still applies with new ones from today. */
function replaceFrom(rules: Rule[], today: DateKey, next: (r: Rule) => Partial<Rule>[], newId: NewId): Rule[] {
  return rules.flatMap((r) => {
    if (!isCurrent(r, today)) return [r];
    const from = r.startsOn > today ? r.startsOn : today;
    return [...retire(r, today), ...next(r).map((change) => ({ ...r, ...change, id: newId(), startsOn: from }))];
  });
}

/**
 * Turns alternating A and B weeks on or off. Turning it on starts both weeks as copies of the one week,
 * with `today` in week A. Turning it off keeps week A.
 */
export function setAlternating(rules: Rule[], anchor: DateKey | null, today: DateKey, newId: NewId): Rule[] {
  return replaceFrom(
    rules,
    today,
    (r) => {
      if (anchor)
        return r.week === null
          ? [
              { week: 'A', anchor },
              { week: 'B', anchor },
            ]
          : [{ anchor }];
      return r.week === 'B' ? [] : [{ week: null, anchor: null }];
    },
    newId,
  );
}

/** Says which week it is now. `weekStart` is the first day of the week holding `today`. */
export function setThisWeek(
  rules: Rule[],
  letter: WeekLetter,
  weekStart: DateKey,
  today: DateKey,
  newId: NewId,
): Rule[] {
  const anchor = letter === 'A' ? weekStart : addDays(weekStart, -7);
  return replaceFrom(rules, today, (r) => [r.week === null ? {} : { anchor }], newId);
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
