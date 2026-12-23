// Rules for what the dataset does not say. The user can correct both on each exercise.
import type { MetricType, MovementPattern, Muscle } from './types';

type Raw = {
  name: string;
  force: string | null;
  category: string;
  equipment: string;
  primaryMuscles: Muscle[];
};

const CARRY = /carry|farmer|yoke|suitcase walk/i;
const HINGE =
  /deadlift|good ?morning|hip thrust|glute bridge|hip lift|swing|hyperextension|pull[- ]?through|\bclean\b|snatch|kickback.*glute/i;
const SQUAT = /squat|lunge|leg press|step[- ]?up|thruster/i;

export function movementPattern(raw: Raw): MovementPattern {
  if (raw.category === 'stretching' || raw.category === 'cardio') return 'other';
  if (CARRY.test(raw.name)) return 'carry';
  if (HINGE.test(raw.name)) return 'hinge';
  if (SQUAT.test(raw.name)) return 'squat';
  if (raw.primaryMuscles.includes('abdominals')) return 'other';
  if (raw.force === 'push') return 'push';
  if (raw.force === 'pull') return 'pull';
  return 'other';
}

export function metricType(raw: Raw): MetricType {
  if (raw.category === 'cardio' || raw.category === 'stretching') return 'duration';
  if (/plank|\bhold\b/i.test(raw.name)) return 'duration';
  if (/\bdips?\b|pull-?ups?|chin-?ups?/i.test(raw.name) && raw.equipment !== 'machine') return 'bodyweight_load';
  if (raw.equipment === 'body only') return 'reps';
  return 'weight_reps';
}
