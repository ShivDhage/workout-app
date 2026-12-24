// Simple rules that suggest what to lift next, and say why. No learning, no hidden scores.
import { addDays, type DateKey } from './dates';
import type { Readiness } from './diary';
import { exerciseHistory, progressPoints } from './progress';
import type { Session, SessionSet } from './session';
import { roundTo } from './session';
import { weeklyTotals } from './stats';
import type { PlannedSet, WeightUnit } from './types';
import { formatNumber, fromKg } from './units';
import { weightKg } from './records';

export type Suggestion = { kind: 'up' | 'down' | 'hold'; weight: number; reason: string };

const working = (sets: SessionSet[]) =>
  sets.filter(
    (s) => s.completedAt && s.setType !== 'warmup' && s.setType !== 'drop' && s.side !== 'right' && s.weight && s.reps,
  );

/**
 * Double progression: reach the top of the rep range on every set, then add weight. Falling short of the
 * bottom twice in a row takes a tenth off. `past` is this exercise's logged sets, oldest session first.
 */
export function suggestWeight(
  planned: PlannedSet[],
  past: SessionSet[][],
  unit: WeightUnit,
  step: number,
  tired = false,
): Suggestion | null {
  const goals = planned.filter((s) => s.setType !== 'warmup' && s.setType !== 'drop');
  const top = goals[0]?.repsMax ?? goals[0]?.repsMin;
  const low = goals[0]?.repsMin ?? top;
  if (!top || !low || goals.some((s) => s.percent || s.seconds != null)) return null;
  const sessions = past.map(working).filter((s) => s.length > 0);
  const last = sessions.at(-1);
  if (!last) return null;
  const heaviest = Math.max(...last.map(weightKg));
  // Back-off sets and ramp-up sets do not count against the top sets.
  const main = last.filter((s) => weightKg(s) >= heaviest * 0.95);
  const weightOf = (s: SessionSet) => (s.unit === unit ? s.weight! : fromKg(weightKg(s), unit));
  const weight = Math.round(Math.max(...main.map(weightOf)) * 100) / 100;
  const shown = `${formatNumber(weight)} ${unit}`;
  const reps = main.map((s) => s.reps!);
  const effort = Math.max(0, ...main.map((s) => s.rpe ?? 0));

  const enough = main.length >= Math.min(goals.length, 2) && reps.every((r) => r >= top);
  if (enough && effort >= 9.5)
    return {
      kind: 'hold',
      weight,
      reason: `You reached ${top} reps, but it was close to your limit. Do it once more.`,
    };
  if (enough && tired)
    return { kind: 'hold', weight, reason: 'You earned more weight, but you checked in tired today. Keep it here.' };
  if (enough)
    return {
      kind: 'up',
      weight: Math.max(roundTo(weight + step, step), roundTo(weight, step) + step),
      reason: `You did ${top} or more on every set at ${shown} last time.`,
    };

  const short = (sets: SessionSet[]) => sets.some((s) => s.reps! < low && weightKg(s) >= heaviest * 0.95);
  const before = sessions.at(-2);
  if (before && short(last) && short(before)) {
    const less = Math.min(roundTo(weight * 0.9, step), weight - step);
    if (less > 0)
      return {
        kind: 'down',
        weight: less,
        reason: `Under ${low} reps two workouts in a row. Build back up from here.`,
      };
  }
  return { kind: 'hold', weight, reason: `Last time: ${reps.join(', ')} at ${shown}. Aim for one more rep.` };
}

/** 0 to 100. Every answer counts the same. */
export const readinessScore = (r: Pick<Readiness, 'sleep' | 'soreness' | 'energy' | 'stress'>) =>
  Math.round(((r.sleep + r.soreness + r.energy + r.stress - 4) / 16) * 100);
export const isTired = (r: Readiness | undefined) => !!r && readinessScore(r) < 40;

export function readinessAdvice(score: number): string {
  if (score >= 70) return 'Good to go. Train as planned.';
  if (score >= 40) return 'Fine to train. See how the warm-up feels before adding weight.';
  return 'Take it easier today: keep the weights where they are, or do a set less.';
}

/** Reasons a lighter week looks due, in plain words. Empty when none apply. */
export function fatigueSigns(sessions: Session[], checks: Readiness[], today: DateKey, weekStartsOn: 0 | 1): string[] {
  const signs: string[] = [];
  const since = addDays(today, -28);
  const recent = sessions.filter((s) => s.localDate >= since);
  const names = new Map(recent.flatMap((s) => s.exercises.map((e) => [e.exerciseId, e.name] as const)));
  const falling = [...names].flatMap(([id, name]) => {
    const points = progressPoints(exerciseHistory(recent, id))
      .map((p) => p.oneRepMaxKg)
      .filter((x) => x != null)
      .slice(-3);
    return points.length === 3 && points[1] < points[0] * 0.98 && points[2] < points[1] * 0.98 ? [name] : [];
  });
  if (falling.length >= 2) signs.push(`${falling.slice(0, 3).join(', ')} went down two workouts in a row.`);

  const lately = checks.filter((c) => c.localDate > addDays(today, -7)).slice(0, 5);
  if (lately.length >= 3 && lately.filter(isTired).length >= lately.length - 1)
    signs.push(`You checked in tired on ${lately.filter(isTired).length} of the last ${lately.length} days.`);

  const weeks = weeklyTotals(sessions, today, weekStartsOn, 9).slice(0, 8);
  const average = weeks.reduce((n, w) => n + w.sets, 0) / weeks.length;
  if (average >= 20 && weeks.every((w) => w.sets >= average * 0.7))
    signs.push('You have trained 8 weeks without a lighter one.');
  return signs;
}
