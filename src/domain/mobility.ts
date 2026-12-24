// Warm-up and cool-down moves for the muscles a workout trains, by library key.
import type { Muscle } from './types';

type Area = 'chest' | 'back' | 'shoulders' | 'arms' | 'hips' | 'thighs' | 'calves' | 'core';
const AREA: Record<Muscle, Area> = {
  chest: 'chest',
  shoulders: 'shoulders',
  triceps: 'arms',
  biceps: 'arms',
  forearms: 'arms',
  traps: 'back',
  lats: 'back',
  'middle back': 'back',
  'lower back': 'hips',
  abdominals: 'core',
  glutes: 'hips',
  abductors: 'hips',
  adductors: 'hips',
  quadriceps: 'thighs',
  hamstrings: 'thighs',
  calves: 'calves',
  neck: 'back',
};

/** Moving, not holding: long holds are for afterwards. */
export const WARMUP: Record<Area, string[]> = {
  chest: ['Dynamic_Chest_Stretch', 'Arm_Circles'],
  back: ['Dynamic_Back_Stretch', 'Cat_Stretch'],
  shoulders: ['Arm_Circles', 'Shoulder_Circles'],
  arms: ['Elbow_Circles', 'Wrist_Circles'],
  hips: ['Standing_Hip_Circles', 'Butt_Lift_Bridge'],
  thighs: ['Bodyweight_Squat', 'Inchworm'],
  calves: ['Ankle_Circles'],
  core: ['Dead_Bug', 'Cat_Stretch'],
};
export const COOLDOWN: Record<Area, string[]> = {
  chest: ['Chest_And_Front_Of_Shoulder_Stretch', 'Behind_Head_Chest_Stretch'],
  back: ['Childs_Pose', 'Upper_Back_Stretch'],
  shoulders: ['Shoulder_Stretch', 'Upward_Stretch'],
  arms: ['Triceps_Stretch', 'Standing_Biceps_Stretch'],
  hips: ['Intermediate_Hip_Flexor_and_Quad_Stretch', 'IT_Band_and_Glute_Stretch'],
  thighs: ['Quad_Stretch', 'Seated_Floor_Hamstring_Stretch'],
  calves: ['Standing_Gastrocnemius_Calf_Stretch'],
  core: ['Spinal_Stretch'],
};

/** Up to five moves, starting with the areas trained most. `muscles` may repeat. */
export function mobilityFor(muscles: Muscle[], kind: 'warmup' | 'cooldown', limit = 5): string[] {
  const table = kind === 'warmup' ? WARMUP : COOLDOWN;
  const counts = new Map<Area, number>();
  for (const m of muscles) counts.set(AREA[m], (counts.get(AREA[m]) ?? 0) + 1);
  const areas = [...counts].sort((a, b) => b[1] - a[1]).map(([a]) => a);
  if (areas.length === 0) areas.push('shoulders', 'hips', 'thighs');
  // The first move of each area, then the second ones.
  return [...new Set([0, 1].flatMap((i) => areas.flatMap((a) => table[a][i] ?? [])))].slice(0, limit);
}
