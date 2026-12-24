export const MUSCLES = [
  'chest',
  'shoulders',
  'triceps',
  'biceps',
  'forearms',
  'traps',
  'lats',
  'middle back',
  'lower back',
  'abdominals',
  'glutes',
  'abductors',
  'adductors',
  'quadriceps',
  'hamstrings',
  'calves',
  'neck',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const EQUIPMENT = [
  'dumbbell',
  'barbell',
  'body only',
  'cable',
  'machine',
  'kettlebells',
  'bands',
  'e-z curl bar',
  'exercise ball',
  'medicine ball',
  'foam roll',
  'other',
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const PATTERNS = ['push', 'pull', 'hinge', 'squat', 'carry', 'other'] as const;
export type MovementPattern = (typeof PATTERNS)[number];
export type Mechanic = 'compound' | 'isolation';
export type MetricType = 'weight_reps' | 'bodyweight_load' | 'reps' | 'duration' | 'distance_time';
export type WeightUnit = 'lb' | 'kg';

export type Cues = { setup: string; move: string; breathe: string; avoid: string };

export type MediaKind = 'photo_pair' | 'youtube' | 'local_video';
export type ExerciseMedia = {
  id: string;
  kind: MediaKind;
  /** photo_pair: dataset folder name. youtube: video id. local_video: file name in app storage. */
  uri: string;
  startSeconds: number | null;
  endSeconds: number | null;
};

export type Exercise = {
  id: string;
  name: string;
  aliases: string[];
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  mechanic: Mechanic | null;
  movementPattern: MovementPattern;
  metricType: MetricType;
  cues: Cues | null;
  instructions: string;
  pinnedNote: string;
  defaultRestSeconds: number | null;
  weightStep: number | null;
  unitOverride: WeightUnit | null;
  trackRecords: boolean;
  isCustom: boolean;
  sourceId: string | null;
  trainingMax?: number | null;
  trainingMaxUnit?: WeightUnit | null;
};

export const SET_TYPES = ['working', 'warmup', 'drop', 'failure', 'amrap', 'rest_pause', 'myo', 'cluster'] as const;
/** Everything except a warm-up counts as a hard set. */
export type SetType = (typeof SET_TYPES)[number];
export type PlannedSet = {
  id: string;
  setType: SetType;
  repsMin: number | null;
  repsMax: number | null;
  weight: number | null;
  weightUnit: WeightUnit | null;
  seconds: number | null;
  /** Target effort, 1 to 10. */
  rpe?: number | null;
  /** Target weight as a percentage of the training max, or of the best estimated one-rep max. */
  percent?: number | null;
};

export type WorkoutExercise = {
  id: string;
  exerciseId: string;
  modifiers: string[];
  eachSide: boolean;
  restSeconds: number | null;
  note: string;
  /** Seconds down, pause, up, pause, such as 3-1-1-0. */
  tempo?: string;
  /** Logs left and right as separate sets. */
  splitSides?: boolean;
  sets: PlannedSet[];
  /** Stand-ins for when this one is not possible yet. Switching trades places with the exercise above. */
  alternates?: Alternate[];
};

export type Alternate = {
  exerciseId: string;
  eachSide: boolean;
  modifiers: string[];
  sets: Omit<PlannedSet, 'id'>[];
};

export type GroupKind = 'warmup' | 'single' | 'superset' | 'circuit';
export type WorkoutGroup = {
  id: string;
  kind: GroupKind;
  colourIndex: number;
  exercises: WorkoutExercise[];
};

export type Workout = {
  id: string;
  name: string;
  focus: string;
  estimatedMinutes: number | null;
  sortOrder: number;
  archivedAt: string | null;
  groups: WorkoutGroup[];
};

export type NewId = () => string;
