// Badges and challenges, worked out from the log, so an edited workout always counts correctly.
import type { DateKey } from './dates';
import type { Challenge, ChallengeKind } from './diary';
import { newRecords } from './records';
import { summary, type Session, type SessionSet } from './session';
import type { WeightUnit } from './types';
import { fromKg } from './units';

export type Badge = {
  id: string;
  group: 'Workouts' | 'Streak' | 'Total lifted' | 'Records';
  title: string;
  target: number;
  value: number;
  earned: boolean;
  /** The day it was reached. Streaks have no day of their own. */
  earnedOn: DateKey | null;
};

const WORKOUTS = [1, 10, 25, 50, 100, 200, 365];
const STREAKS = [2, 4, 8, 12, 26, 52];
const RECORDS = [1, 10, 25, 50, 100];
const LIFTED: Record<WeightUnit, number[]> = {
  lb: [10_000, 100_000, 250_000, 500_000, 1_000_000],
  kg: [5_000, 50_000, 100_000, 250_000, 500_000],
};

export function badges(
  sessions: Session[],
  longestStreak: number,
  unit: WeightUnit,
  tracked: (exerciseId: string) => boolean,
): Badge[] {
  const ordered = [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const lifted: number[] = [];
  const records: number[] = [];
  let kg = 0;
  let found = 0;
  const before = new Map<string, SessionSet[]>();
  ordered.forEach((s) => {
    kg += summary(s).volumeKg;
    for (const e of s.exercises) {
      const earlier = before.get(e.exerciseId) ?? [];
      if (tracked(e.exerciseId) && newRecords(e.sets, earlier).length > 0) found += 1;
      before.set(e.exerciseId, [...earlier, ...e.sets]);
    }
    lifted.push(fromKg(kg, unit));
    records.push(found);
  });
  const reached = (totals: number[], target: number) => {
    const at = totals.findIndex((t) => t >= target);
    return { earned: at >= 0, earnedOn: at < 0 ? null : ordered[at].localDate };
  };
  const count = ordered.map((_, i) => i + 1);
  const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
  return [
    ...WORKOUTS.map((target) => ({
      id: `workouts-${target}`,
      group: 'Workouts' as const,
      title: target === 1 ? 'First workout' : plural(target, 'workout'),
      target,
      value: ordered.length,
      ...reached(count, target),
    })),
    ...STREAKS.map((target) => ({
      id: `streak-${target}`,
      group: 'Streak' as const,
      title: `${target} weeks in a row`,
      target,
      value: longestStreak,
      earned: longestStreak >= target,
      earnedOn: null,
    })),
    ...LIFTED[unit].map((target) => ({
      id: `lifted-${target}`,
      group: 'Total lifted' as const,
      title: `${target.toLocaleString()} ${unit}`,
      target,
      value: Math.round(lifted.at(-1) ?? 0),
      ...reached(lifted, target),
    })),
    ...RECORDS.map((target) => ({
      id: `records-${target}`,
      group: 'Records' as const,
      title: target === 1 ? 'First record' : plural(target, 'record'),
      target,
      value: found,
      ...reached(records, target),
    })),
  ];
}

export const CHALLENGE_NAMES: Record<ChallengeKind, string> = {
  workouts: 'workouts',
  days: 'training days',
  sets: 'working sets',
  volume: 'lifted',
  minutes: 'minutes',
};

/** Totals between two dates, inclusive. Volume is in kg. */
export function challengeValue(
  challenge: Pick<Challenge, 'kind' | 'startsOn' | 'endsOn'>,
  sessions: Session[],
): number {
  const inside = sessions.filter((s) => s.localDate >= challenge.startsOn && s.localDate <= challenge.endsOn);
  if (challenge.kind === 'workouts') return inside.length;
  if (challenge.kind === 'days') return new Set(inside.map((s) => s.localDate)).size;
  return inside.map(summary).reduce((sum, s) => {
    if (challenge.kind === 'sets') return sum + s.sets;
    return sum + (challenge.kind === 'volume' ? s.volumeKg : s.seconds / 60);
  }, 0);
}
