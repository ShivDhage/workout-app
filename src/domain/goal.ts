import { weekOf, type DateKey } from './dates';
import { plannedOn, type Schedule } from './schedule';

/** The owner's own number from a week on. Null follows the plan. */
export type GoalChange = { from: DateKey; goal: number | null };

const ALWAYS = '0000-01-01';

/** A new goal counts from this week, so weeks that are over keep the one they had. */
export function changeGoal(log: GoalChange[], before: number | null, goal: number | null, week: DateKey): GoalChange[] {
  const start = log.length ? log : [{ from: ALWAYS, goal: before }];
  return [...start.filter((c) => c.from < week), { from: week, goal }];
}

/**
 * Training days aimed for in the week that starts on a date: the owner's own number at the time, else the days
 * planned that week, else three. Alternating weeks can have different numbers.
 */
export function weekGoal(log: GoalChange[], schedule: Schedule, weekStart: DateKey): number {
  const custom = log.filter((c) => c.from <= weekStart).at(-1)?.goal;
  if (custom) return custom;
  const days = weekOf(weekStart, new Date(`${weekStart}T00:00:00Z`).getUTCDay() === 0 ? 0 : 1);
  return days.filter((d) => plannedOn(d, schedule).length > 0).length || 3;
}
