import type { Exercise, Muscle, Workout } from './types';

export type BodySlug =
  | 'abs'
  | 'deltoids'
  | 'trapezius'
  | 'upper-back'
  | 'lower-back'
  | 'gluteal'
  | 'hamstring'
  | 'forearm'
  | 'chest'
  | 'biceps'
  | 'triceps'
  | 'quadriceps'
  | 'calves'
  | 'adductors'
  | 'neck';

export const BODY_SLUG: Record<Muscle, BodySlug> = {
  abdominals: 'abs',
  shoulders: 'deltoids',
  traps: 'trapezius',
  lats: 'upper-back',
  'middle back': 'upper-back',
  'lower back': 'lower-back',
  glutes: 'gluteal',
  abductors: 'gluteal',
  hamstrings: 'hamstring',
  forearms: 'forearm',
  chest: 'chest',
  biceps: 'biceps',
  triceps: 'triceps',
  quadriceps: 'quadriceps',
  calves: 'calves',
  adductors: 'adductors',
  neck: 'neck',
};

const SHORT: Partial<Record<Muscle, string>> = { quadriceps: 'quads', abdominals: 'abs' };

export function muscleNames(muscles: Muscle[]): string {
  const text = muscles.map((m) => SHORT[m] ?? m).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Body map entries. Intensity 2 is a main muscle and wins over 1 (also working). */
export function bodyMap(primary: Muscle[], secondary: Muscle[]) {
  const levels = new Map<BodySlug, number>();
  for (const m of secondary) levels.set(BODY_SLUG[m], 1);
  for (const m of primary) levels.set(BODY_SLUG[m], 2);
  return [...levels].map(([slug, intensity]) => ({ slug, intensity }));
}

/** The muscles a workout trains most, leaving out the warm up. */
export function mainMuscles(workout: Workout, exercises: Map<string, Exercise>, limit = 3): Muscle[] {
  const counts = new Map<Muscle, number>();
  for (const group of workout.groups) {
    if (group.kind === 'warmup') continue;
    for (const item of group.exercises) {
      for (const m of exercises.get(item.exerciseId)?.primaryMuscles ?? []) {
        counts.set(m, (counts.get(m) ?? 0) + Math.max(1, item.sets.length));
      }
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([m]) => m);
}
