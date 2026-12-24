import { weekOf, type DateKey } from './dates';
import { plannedOn, type Schedule } from './schedule';

/** Training days aimed for this week: the owner's own number, else the days planned, else three. */
export function weekGoal(custom: number | null, schedule: Schedule, today: DateKey, weekStartsOn: 0 | 1): number {
  if (custom) return custom;
  const planned = weekOf(today, weekStartsOn).filter((d) => plannedOn(d, schedule).length > 0).length;
  return planned || 3;
}
