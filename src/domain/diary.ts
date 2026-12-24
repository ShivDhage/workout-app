// What is kept besides workouts: body, photos, readiness, food, drink, cardio, challenges and programs.
import type { DateKey } from './dates';
import type { WeightUnit } from './types';

export const METRICS = [
  'weight',
  'body_fat',
  'waist',
  'chest',
  'shoulders',
  'hips',
  'neck',
  'left_arm',
  'right_arm',
  'left_thigh',
  'right_thigh',
  'left_calf',
  'right_calf',
] as const;
export type MetricKind = (typeof METRICS)[number];
/** `unit` is what was typed. `base` is the same reading in kg, cm or percent. */
export type BodyMetric = {
  id: string;
  localDate: DateKey;
  kind: MetricKind;
  value: number;
  unit: WeightUnit | 'in' | 'cm' | '%';
  base: number;
  /** Set when it came from Apple Health, so it is not read twice. */
  source: string | null;
};

export const POSES = ['front', 'side', 'back'] as const;
export type Pose = (typeof POSES)[number];
export type ProgressPhoto = { id: string; localDate: DateKey; pose: Pose; file: string };

export type Readiness = {
  id: string;
  localDate: DateKey;
  /** 1 is worst and 5 is best for all four, so "soreness 5" means not sore. */
  sleep: number;
  soreness: number;
  energy: number;
  stress: number;
  restingHr: number | null;
};

export const CHALLENGE_KINDS = ['workouts', 'days', 'sets', 'volume', 'minutes'] as const;
export type ChallengeKind = (typeof CHALLENGE_KINDS)[number];
/** Volume targets are in kg. */
export type Challenge = {
  id: string;
  kind: ChallengeKind;
  target: number;
  startsOn: DateKey;
  endsOn: DateKey;
};

export type Nutrients = { kcal: number; protein: number; carbs: number; fat: number };
/** One thing in a recipe or a photo of a plate. Amounts are for the whole portion. */
export type FoodPart = Nutrients & { name: string; portion: string };
/** Numbers are for one serving. A recipe also keeps its parts. */
export type Food = Nutrients & {
  id: string;
  name: string;
  brand: string;
  barcode: string | null;
  serving: string;
  grams: number | null;
  parts: FoodPart[] | null;
};

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealSlot = (typeof MEALS)[number];
/** Numbers are totals for what was eaten, copied so that editing a food leaves the past alone. */
export type MealEntry = Nutrients & {
  id: string;
  localDate: DateKey;
  slot: MealSlot;
  name: string;
  portion: string;
  foodId: string | null;
  photo: string | null;
};

/** Water in ml, or one dose of a supplement by name. */
export type Intake = { id: string; localDate: DateKey; kind: string; amount: number };

export const ACTIVITY_KINDS = [
  'run',
  'walk',
  'ride',
  'hike',
  'treadmill',
  'bike',
  'rower',
  'elliptical',
  'stairs',
  'jump_rope',
  'other',
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
export type MachineDetails = Partial<Record<'incline' | 'level' | 'cadence' | 'spm' | 'watts', number>>;
export type RoutePoint = { lat: number; lon: number; at: number; alt: number | null; gap?: boolean };
export type Activity = {
  id: string;
  kind: ActivityKind;
  localDate: DateKey;
  startedAt: string;
  seconds: number;
  distanceM: number | null;
  climbM: number | null;
  calories: number | null;
  averageHr: number | null;
  details: MachineDetails | null;
  route: RoutePoint[] | null;
  note: string;
};

/** A program the owner started. The plan is copied in, so editing workouts later does not change it. */
export type ProgramRun = {
  id: string;
  name: string;
  startsOn: DateKey;
  weeks: ProgramWeek[];
  endedOn: DateKey | null;
};
export type ProgramWeek = { kind: 'build' | 'deload'; sets: number; effort: number | null };

export type Tables = {
  body_metrics: BodyMetric;
  progress_photos: ProgressPhoto;
  readiness: Readiness;
  challenges: Challenge;
  foods: Food;
  meals: MealEntry;
  intakes: Intake;
  activities: Activity;
  program_runs: ProgramRun;
};
