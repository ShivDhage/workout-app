import type { Workout } from './types';

const SECONDS_PER_REP = 4;
const CHANGE_SECONDS = 15;
const GROUP_SETUP_SECONDS = 120;
export const DEFAULT_REST_SECONDS = 90;

/** Rounded to 5 minutes. A group rests once per round. */
export function estimateMinutes(workout: Workout, defaultRest = DEFAULT_REST_SECONDS): number {
  let total = 0;
  for (const group of workout.groups) {
    if (group.exercises.length === 0) continue;
    const sides = (eachSide: boolean) => (eachSide ? 2 : 1);
    for (const item of group.exercises) {
      for (const set of item.sets) {
        const work = set.seconds ?? (set.repsMax ?? set.repsMin ?? 10) * SECONDS_PER_REP;
        total += work * sides(item.eachSide) + CHANGE_SECONDS;
      }
    }
    if (group.kind === 'warmup') continue;
    const rounds = Math.max(...group.exercises.map((item) => item.sets.length));
    const last = group.exercises[group.exercises.length - 1];
    total += rounds * (last.restSeconds ?? defaultRest) + GROUP_SETUP_SECONDS;
  }
  if (total === 0) return 0;
  return Math.max(5, Math.round(total / 300) * 5);
}
