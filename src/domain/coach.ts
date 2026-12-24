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

export type Suggestion = {
  kind: 'up' | 'down' | 'hold';
  /** One for each working set, in order. A pyramid keeps its steps. */
  weights: number[];
  reason: string;
};
/** One earlier time in the same spot of the same workout. */
export type PastTry = { sets: SessionSet[]; plan: PlannedSet[] };

type Counted = Pick<SessionSet, 'setType'> & Partial<Pick<SessionSet, 'side'>>;
/** Warm-ups, drop sets and the second side do not decide the next weight. */
const counts = (s: Counted) => s.setType !== 'warmup' && s.setType !== 'drop' && s.side !== 'right';
const targets = (plan: PlannedSet[]) => JSON.stringify(plan.filter(counts).map((s) => [s.repsMin, s.repsMax]));

/** Earlier tries of one planned exercise, oldest first. A lift done twice in a workout has two separate histories. */
export function pastTries(
  sessions: Session[],
  workoutId: string | null,
  planId: string | undefined,
  exerciseId: string,
): PastTry[] {
  if (!workoutId || !planId) return [];
  return sessions
    .filter((s) => s.workoutId === workoutId)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .flatMap((s) => {
      const item = s.exercises.find((e) => e.plan?.id === planId && e.exerciseId === exerciseId);
      return item?.sets.some((x) => x.completedAt) ? [{ sets: item.sets, plan: item.plan!.sets }] : [];
    });
}

/**
 * Double progression: reach the top of the rep range on every set, then add weight. Falling short of the bottom
 * twice in a row takes a tenth off. Each set is held against what was planned for it.
 */
export function suggestWeight(
  planned: PlannedSet[],
  past: PastTry[],
  unit: WeightUnit,
  step: number,
  { tired = false, name = '' }: { tired?: boolean; name?: string } = {},
): Suggestion | null {
  const goals = planned.filter(counts);
  if (!goals.length || goals.some((s) => !s.repsMin || s.percent || s.seconds != null)) return null;
  // On an assisted lift more weight makes it easier, so "add weight" would be backwards.
  if (/\bassist/i.test(name)) return null;
  const last = past.at(-1);
  // Reps from a different plan say nothing about this one.
  if (!last || targets(last.plan) !== targets(planned)) return null;
  /** The sets that were ticked, each in its place in the plan. */
  const row = (t: PastTry) =>
    t.sets
      .filter(counts)
      .slice(0, goals.length)
      .map((s) => (s.completedAt && s.weight && s.reps ? s : null));
  const done = row(last);
  const logged = done.filter((s) => s !== null);
  if (!logged.length) return null;
  const weightOf = (s: SessionSet) => Math.round((s.unit === unit ? s.weight! : fromKg(weightKg(s), unit)) * 100) / 100;
  const before = logged.map(weightOf);
  const level = before.every((w) => w === before[0]);
  const reps = logged.map((s) => s.reps!);
  const effort = Math.max(0, ...logged.map((s) => s.rpe ?? 0));
  const hold = (reason: string): Suggestion => ({ kind: 'hold', weights: before, reason });

  const full = done.length === goals.length && logged.length === goals.length;
  // An open top ("5+") is reached at the bottom number.
  const reached = full && goals.every((g, i) => reps[i] >= (g.repsMax ?? g.repsMin!));
  if (reached && effort >= 9.5)
    return hold('You reached the top of every set, but it was close to your limit. Do it once more.');
  if (reached && tired) return hold('You earned more weight, but you checked in tired today. Keep it here.');
  if (reached)
    return {
      kind: 'up',
      weights: before.map((w) => Math.max(roundTo(w + step, step), roundTo(w, step) + step)),
      reason: level
        ? `You reached the top of every set at ${formatNumber(before[0])} ${unit} last time.`
        : 'You reached the top of every set last time.',
    };

  const short = (t: PastTry) =>
    targets(t.plan) === targets(planned) && row(t).some((s, i) => s && s.reps! < goals[i].repsMin!);
  const earlier = past.at(-2);
  if (earlier && short(last) && short(earlier)) {
    const less = before.map((w) => Math.min(roundTo(w * 0.9, step), roundTo(w - step, step)));
    if (less.every((w) => w > 0))
      return {
        kind: 'down',
        weights: less,
        reason: 'Under the lowest rep target two workouts in a row. Build back up from here.',
      };
  }
  const did = level
    ? `${reps.join(', ')} at ${formatNumber(before[0])} ${unit}`
    : logged.map((s, i) => `${formatNumber(before[i])} × ${s.reps}`).join(', ');
  return hold(
    full
      ? `Last time: ${did}. Aim for one more rep.`
      : `Last time: ${did}, ${logged.length} of ${goals.length} sets. Finish them all before adding weight.`,
  );
}

/** Which sets of a workout a suggestion would change, and to what. */
export function suggestedWeights(sets: SessionSet[], { weights }: Suggestion, unit: WeightUnit): Map<string, number> {
  const out = new Map<string, number>();
  let at = -1;
  for (const s of sets) {
    if (s.setType === 'warmup' || s.setType === 'drop') continue;
    // The right side follows the left one.
    if (s.side !== 'right') at += 1;
    const weight = weights[Math.min(Math.max(at, 0), weights.length - 1)];
    if (!s.completedAt && (s.weight !== weight || s.unit !== unit)) out.set(s.id, weight);
  }
  return out;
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
