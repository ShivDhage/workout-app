import { newItem, newSet } from './builder';
import type { Exercise, NewId, Workout, WorkoutGroup } from './types';

export const SAMPLE_GROUPS: { warmup?: boolean; keys: string[] }[] = [
  { warmup: true, keys: ['Stairmaster'] },
  { keys: ['Dumbbell_Bench_Press', 'Goblet_Squat', 'Side_Lateral_Raise'] },
  { keys: ['Bent_Over_Two-Dumbbell_Row', 'custom:db-deadlift', 'Dumbbell_One-Arm_Shoulder_Press'] },
  { keys: ['Dips_-_Chest_Version', 'Reverse_Flyes', 'Front_Dumbbell_Raise'] },
];

/** `find` looks an exercise up by its dataset key. */
export function sampleWorkout(find: (key: string) => Exercise, newId: NewId, sortOrder: number): Workout {
  let colour = 0;
  const groups: WorkoutGroup[] = SAMPLE_GROUPS.map(({ warmup, keys }) => ({
    id: newId(),
    kind: warmup ? 'warmup' : 'superset',
    colourIndex: warmup ? 0 : colour++,
    exercises: keys.map((key) => {
      const item = newItem(newId, find(key), warmup);
      if (warmup) return item;
      return {
        ...item,
        eachSide: key === 'Dumbbell_One-Arm_Shoulder_Press',
        sets: Array.from({ length: 4 }, () => newSet(newId, { repsMin: 6, repsMax: 6 })),
      };
    }),
  }));
  return {
    id: newId(),
    name: 'Workout A',
    focus: 'Full body',
    estimatedMinutes: null,
    sortOrder,
    archivedAt: null,
    groups,
  };
}
