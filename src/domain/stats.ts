// What the progress screens show, worked out from finished sessions.
import { addDays, weekOf, type DateKey } from './dates';
import { BODY_SLUG, type BodySlug } from './muscles';
import { summary, type Session } from './session';
import type { Exercise, Muscle } from './types';

export type WeekTotal = {
  start: DateKey;
  workouts: number;
  days: number;
  sets: number;
  minutes: number;
  volumeKg: number;
};

/** The last `count` weeks, oldest first, ending with this one. Empty weeks are kept. */
export function weeklyTotals(sessions: Session[], today: DateKey, weekStartsOn: 0 | 1, count: number): WeekTotal[] {
  const current = weekOf(today, weekStartsOn)[0];
  const weeks = Array.from({ length: count }, (_, i) => ({
    start: addDays(current, (i - count + 1) * 7),
    workouts: 0,
    days: 0,
    sets: 0,
    minutes: 0,
    volumeKg: 0,
  }));
  const byStart = new Map(weeks.map((w) => [w.start, w]));
  const seen = new Set<string>();
  for (const session of sessions) {
    const week = byStart.get(weekOf(session.localDate, weekStartsOn)[0]);
    if (!week) continue;
    const totals = summary(session);
    week.workouts += 1;
    if (!seen.has(session.localDate)) week.days += 1;
    seen.add(session.localDate);
    week.sets += totals.sets;
    week.minutes += Math.round(totals.seconds / 60);
    week.volumeKg += totals.volumeKg;
  }
  return weeks;
}

/** Working sets per muscle between two dates, inclusive. A muscle that only helps gets half a set. */
export function muscleSets(
  sessions: Session[],
  exercises: Map<string, Exercise>,
  from: DateKey,
  to: DateKey,
): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  const add = (m: Muscle, n: number) => out.set(m, (out.get(m) ?? 0) + n);
  for (const session of sessions) {
    if (session.localDate < from || session.localDate > to) continue;
    for (const item of session.exercises) {
      const exercise = exercises.get(item.exerciseId);
      if (!exercise || item.group.kind === 'warmup') continue;
      const sets = item.sets
        .filter((s) => s.completedAt && s.setType !== 'warmup')
        .reduce((n, s) => n + (s.side === 'both' ? 1 : 0.5), 0);
      if (!sets) continue;
      for (const m of exercise.primaryMuscles) add(m, sets);
      for (const m of exercise.secondaryMuscles) add(m, sets / 2);
    }
  }
  return out;
}

export type SetTarget = { low: number; high: number };
/** A common starting range for weekly hard sets. The owner can change each one. */
export const DEFAULT_TARGET: SetTarget = { low: 10, high: 20 };
const SMALLER: Muscle[] = ['forearms', 'traps', 'lower back', 'abdominals', 'abductors', 'adductors', 'calves', 'neck'];
export const targetFor = (muscle: Muscle, custom: Partial<Record<Muscle, SetTarget>> = {}): SetTarget =>
  custom[muscle] ?? (SMALLER.includes(muscle) ? { low: 4, high: 12 } : DEFAULT_TARGET);

/** Four steps for the body map: started, close, in range, above. */
export function volumeLevel(sets: number, target: SetTarget): 0 | 1 | 2 | 3 | 4 {
  if (sets <= 0) return 0;
  if (sets < target.low / 2) return 1;
  if (sets < target.low) return 2;
  return sets <= target.high ? 3 : 4;
}

/** The body map draws some muscles together, so the busiest one decides the colour. */
export function toBodyMap(levels: Map<Muscle, number>): { slug: BodySlug; intensity: number }[] {
  const out = new Map<BodySlug, number>();
  for (const [muscle, level] of levels) {
    const slug = BODY_SLUG[muscle];
    if (level > 0) out.set(slug, Math.max(out.get(slug) ?? 0, level));
  }
  return [...out].map(([slug, intensity]) => ({ slug, intensity }));
}

/**
 * Hours a muscle is likely to want after training: 24, plus 5 for each hard set, up to 84.
 * An estimate from sets and time only. It knows nothing about sleep or soreness.
 */
export function recovery(sessions: Session[], exercises: Map<string, Exercise>, now: number): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  for (const session of sessions) {
    const ended = new Date(session.endedAt ?? session.startedAt).getTime();
    const hours = (now - ended) / 3_600_000;
    if (hours < 0 || hours > 84) continue;
    for (const [muscle, sets] of muscleSets([session], exercises, session.localDate, session.localDate)) {
      const needed = Math.min(84, 24 + sets * 5);
      const part = Math.min(1, hours / needed);
      out.set(muscle, Math.min(out.get(muscle) ?? 1, part));
    }
  }
  return out;
}

/**
 * Weeks in a row that met the goal, ending now. The current week adds to the streak once it is met and never breaks
 * it before it is over. A frozen week is stepped over.
 */
export function weekStreak(
  sessions: Session[],
  today: DateKey,
  weekStartsOn: 0 | 1,
  /** The goal of the week that starts on a date. */
  goal: (weekStart: DateKey) => number,
  frozen: ReadonlySet<DateKey> = new Set(),
): { current: number; best: number } {
  if (sessions.length === 0) return { current: 0, best: 0 };
  const first = sessions.reduce((min, s) => (s.localDate < min ? s.localDate : min), today);
  const span = Math.round((Date.parse(today) - Date.parse(first)) / 86_400_000 / 7) + 2;
  const weeks = weeklyTotals(sessions, today, weekStartsOn, span);
  let run = 0;
  let best = 0;
  for (const [i, week] of weeks.entries()) {
    if (week.days >= goal(week.start)) run += 1;
    else if (i !== weeks.length - 1 && !frozen.has(week.start)) run = 0;
    best = Math.max(best, run);
  }
  return { current: run, best };
}

/** Sets a day for the consistency grid, as columns of weeks. Days after today are null. */
export function consistency(sessions: Session[], today: DateKey, weekStartsOn: 0 | 1, weeks: number) {
  const sets = new Map<DateKey, number>();
  for (const s of sessions) sets.set(s.localDate, (sets.get(s.localDate) ?? 0) + Math.max(1, summary(s).sets));
  const current = weekOf(today, weekStartsOn)[0];
  return Array.from({ length: weeks }, (_, w) =>
    weekOf(addDays(current, (w - weeks + 1) * 7), weekStartsOn).map((date) => ({
      date,
      sets: date > today ? null : (sets.get(date) ?? 0),
    })),
  );
}

export const REGIONS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'] as const;
export type Region = (typeof REGIONS)[number];
const REGION: Record<Muscle, Region> = {
  chest: 'Chest',
  lats: 'Back',
  'middle back': 'Back',
  'lower back': 'Back',
  traps: 'Back',
  neck: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Arms',
  triceps: 'Arms',
  forearms: 'Arms',
  quadriceps: 'Legs',
  hamstrings: 'Legs',
  glutes: 'Legs',
  calves: 'Legs',
  abductors: 'Legs',
  adductors: 'Legs',
  abdominals: 'Core',
};

/** Share of the work each part of the body got, from 0 to 1, in a fixed order. */
export function split(sets: Map<Muscle, number>): { region: Region; sets: number; share: number }[] {
  const totals = new Map<Region, number>();
  let all = 0;
  for (const [muscle, n] of sets) {
    totals.set(REGION[muscle], (totals.get(REGION[muscle]) ?? 0) + n);
    all += n;
  }
  return REGIONS.map((region) => {
    const n = totals.get(region) ?? 0;
    return { region, sets: n, share: all ? n / all : 0 };
  });
}
