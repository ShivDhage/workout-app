// Ready-made workouts and programs. Exercises are named by their library key.
import { newItem, newSet, updateItem } from './builder';
import type { DateKey } from './dates';
import type { ProgramWeek } from './diary';
import type { Equipment, Exercise, NewId, Workout, WorkoutGroup } from './types';

export const KITS = ['none', 'dumbbells', 'gym'] as const;
export type Kit = (typeof KITS)[number];
export const KIT_NAMES: Record<Kit, string> = { none: 'No equipment', dumbbells: 'Dumbbells', gym: 'Full gym' };
export const KIT_EQUIPMENT: Record<Kit, Equipment[]> = {
  none: ['body only'],
  dumbbells: ['body only', 'dumbbell', 'other'],
  gym: [
    'body only',
    'dumbbell',
    'barbell',
    'cable',
    'machine',
    'kettlebells',
    'bands',
    'e-z curl bar',
    'exercise ball',
    'medicine ball',
    'foam roll',
    'other',
  ],
};

/** "key 3x8-12", "key 3x30s" or "key 3x10 each". A "+" in front joins the line above as a superset. */
export type Template = {
  id: string;
  name: string;
  focus: string;
  kit: Kit;
  rest: number;
  lines: string[];
};

export const TEMPLATES: Template[] = [
  {
    id: 'express-body',
    name: '20-minute bodyweight',
    focus: 'Full body',
    kit: 'none',
    rest: 45,
    lines: ['Bodyweight_Squat 3x15-20', '+ Pushups 3x8-15', 'Butt_Lift_Bridge 3x15', '+ Plank 3x30s'],
  },
  {
    id: 'hotel',
    name: 'Hotel room',
    focus: 'Full body, no equipment',
    kit: 'none',
    rest: 60,
    lines: [
      'Bodyweight_Walking_Lunge 3x10 each',
      'Pushups 4x8-15',
      'Single_Leg_Glute_Bridge 3x10 each',
      'Superman 3x12',
      'Mountain_Climbers 3x30s',
      'Dead_Bug 3x8 each',
    ],
  },
  {
    id: 'sweat',
    name: 'Bodyweight circuit',
    focus: 'Conditioning',
    kit: 'none',
    rest: 60,
    lines: ['Burpees 4x30s', '+ Bodyweight_Squat 4x20', '+ Mountain_Climbers 4x30s', '+ Air_Bike 4x20'],
  },
  {
    id: 'express-db',
    name: '20-minute dumbbells',
    focus: 'Full body',
    kit: 'dumbbells',
    rest: 60,
    lines: ['Goblet_Squat 3x8-12', '+ Dumbbell_Bench_Press 3x8-12', 'Bent_Over_Two-Dumbbell_Row 3x8-12'],
  },
  {
    id: 'db-full',
    name: 'Dumbbell full body',
    focus: 'Full body',
    kit: 'dumbbells',
    rest: 90,
    lines: [
      'Goblet_Squat 3x8-12',
      'Dumbbell_Bench_Press 3x8-12',
      'custom:db-deadlift 3x8-12',
      'One-Arm_Dumbbell_Row 3x8-12 each',
      'Dumbbell_Shoulder_Press 2x8-12',
      '+ Dumbbell_Bicep_Curl 2x10-15',
      'Plank 3x40s',
    ],
  },
  {
    id: 'db-upper',
    name: 'Dumbbell upper body',
    focus: 'Chest, back and arms',
    kit: 'dumbbells',
    rest: 75,
    lines: [
      'Dumbbell_Bench_Press 4x8-12',
      'One-Arm_Dumbbell_Row 4x8-12 each',
      'Dumbbell_Shoulder_Press 3x8-12',
      'Side_Lateral_Raise 3x12-20',
      'Hammer_Curls 3x10-15',
      '+ Lying_Dumbbell_Tricep_Extension 3x10-15',
    ],
  },
  {
    id: 'db-lower',
    name: 'Dumbbell lower body',
    focus: 'Legs and core',
    kit: 'dumbbells',
    rest: 90,
    lines: [
      'Goblet_Squat 4x8-12',
      'custom:db-deadlift 4x8-12',
      'Dumbbell_Lunges 3x10 each',
      'Single_Leg_Glute_Bridge 3x12 each',
      'Crunches 3x15-20',
    ],
  },
  {
    id: 'gym-full-a',
    name: 'Full body A',
    focus: 'Full body',
    kit: 'gym',
    rest: 120,
    lines: [
      'Barbell_Squat 3x5-8',
      'Barbell_Bench_Press_-_Medium_Grip 3x5-8',
      'Seated_Cable_Rows 3x8-12',
      'Side_Lateral_Raise 2x12-20',
      'Plank 3x40s',
    ],
  },
  {
    id: 'gym-full-b',
    name: 'Full body B',
    focus: 'Full body',
    kit: 'gym',
    rest: 120,
    lines: [
      'Romanian_Deadlift 3x6-10',
      'Dumbbell_Shoulder_Press 3x8-12',
      'Wide-Grip_Lat_Pulldown 3x8-12',
      'Leg_Press 3x10-15',
      'Hanging_Leg_Raise 3x8-15',
    ],
  },
  {
    id: 'push',
    name: 'Push',
    focus: 'Chest, shoulders and triceps',
    kit: 'gym',
    rest: 105,
    lines: [
      'Barbell_Bench_Press_-_Medium_Grip 4x5-8',
      'Dumbbell_Shoulder_Press 3x8-12',
      'Incline_Dumbbell_Press 3x8-12',
      'Side_Lateral_Raise 3x12-20',
      'Triceps_Pushdown 3x10-15',
    ],
  },
  {
    id: 'pull',
    name: 'Pull',
    focus: 'Back and biceps',
    kit: 'gym',
    rest: 105,
    lines: [
      'Bent_Over_Barbell_Row 4x5-8',
      'Wide-Grip_Lat_Pulldown 3x8-12',
      'Seated_Cable_Rows 3x8-12',
      'Face_Pull 3x12-20',
      'Dumbbell_Bicep_Curl 3x10-15',
    ],
  },
  {
    id: 'legs',
    name: 'Legs',
    focus: 'Legs and core',
    kit: 'gym',
    rest: 120,
    lines: [
      'Barbell_Squat 4x5-8',
      'Romanian_Deadlift 3x8-12',
      'Leg_Press 3x10-15',
      'Lying_Leg_Curls 3x10-15',
      'Standing_Calf_Raises 4x10-15',
      'Hanging_Leg_Raise 3x8-15',
    ],
  },
  {
    id: 'gym-upper',
    name: 'Upper body',
    focus: 'Chest, back, shoulders and arms',
    kit: 'gym',
    rest: 105,
    lines: [
      'Barbell_Bench_Press_-_Medium_Grip 4x5-8',
      'Bent_Over_Barbell_Row 4x6-10',
      'Dumbbell_Shoulder_Press 3x8-12',
      'Wide-Grip_Lat_Pulldown 3x8-12',
      'Triceps_Pushdown 2x10-15',
      '+ Dumbbell_Bicep_Curl 2x10-15',
    ],
  },
  {
    id: 'gym-lower',
    name: 'Lower body',
    focus: 'Legs and core',
    kit: 'gym',
    rest: 120,
    lines: [
      'Barbell_Deadlift 3x4-6',
      'Leg_Press 3x8-12',
      'Leg_Extensions 3x10-15',
      'Seated_Leg_Curl 3x10-15',
      'Standing_Calf_Raises 3x10-15',
      'Plank 3x45s',
    ],
  },
];

export const GOALS = ['strength', 'muscle', 'fitness'] as const;
export type Goal = (typeof GOALS)[number];
export const LEVELS = ['new', 'some', 'years'] as const;
export type Level = (typeof LEVELS)[number];
export const LIMITS = ['shoulders', 'lower back', 'knees', 'wrists'] as const;
export type Limit = (typeof LIMITS)[number];
export type Profile = { goal: Goal; level: Level; days: number; kit: Kit; limits: Limit[] };

/** Gentler choices for a joint that needs care. A swap may itself be swapped by another limit. */
export const EASIER: Record<Limit, Record<string, string>> = {
  shoulders: {
    'Barbell_Bench_Press_-_Medium_Grip': 'Dumbbell_Bench_Press',
    Dumbbell_Shoulder_Press: 'Side_Lateral_Raise',
    Incline_Dumbbell_Press: 'Butterfly',
  },
  'lower back': {
    Barbell_Squat: 'Leg_Press',
    Barbell_Deadlift: 'Barbell_Hip_Thrust',
    Romanian_Deadlift: 'Lying_Leg_Curls',
    'custom:db-deadlift': 'Single_Leg_Glute_Bridge',
    'custom:db-romanian-deadlift': 'Lying_Leg_Curls',
    Bent_Over_Barbell_Row: 'Seated_Cable_Rows',
    'Bent_Over_Two-Dumbbell_Row': 'One-Arm_Dumbbell_Row',
    Superman: 'Dead_Bug',
  },
  knees: {
    Barbell_Squat: 'Romanian_Deadlift',
    Leg_Press: 'Barbell_Hip_Thrust',
    Leg_Extensions: 'Seated_Leg_Curl',
    Dumbbell_Lunges: 'Single_Leg_Glute_Bridge',
    Bodyweight_Walking_Lunge: 'Single_Leg_Glute_Bridge',
    Bodyweight_Squat: 'Butt_Lift_Bridge',
    Burpees: 'Dead_Bug',
  },
  wrists: {
    'Barbell_Bench_Press_-_Medium_Grip': 'Dumbbell_Bench_Press',
    Pushups: 'Superman',
    Mountain_Climbers: 'Air_Bike',
    Burpees: 'Bodyweight_Squat',
  },
};

const RANGE: Record<Goal, [number, number] | null> = { strength: [4, 6], muscle: null, fitness: [12, 15] };

function easier(key: string, limits: Limit[]): string {
  let out = key;
  for (const limit of limits) out = EASIER[limit][out] ?? out;
  return limits.some((l) => EASIER[l][out]) ? key : out;
}

export function buildTemplate(
  template: Template,
  find: (key: string) => Exercise,
  newId: NewId,
  sortOrder: number,
  profile?: Pick<Profile, 'goal' | 'limits'>,
): Workout {
  const groups: WorkoutGroup[] = [];
  const used = new Set<string>();
  for (const line of template.lines) {
    const m = /^(\+ )?(\S+) (\d+)x(\d+)(?:-(\d+))?(s)?( each)?$/.exec(line);
    if (!m) throw new Error(`Bad template line: ${line}`);
    const [, joined, wanted, sets, low, high, timed, each] = m;
    let key = easier(wanted, profile?.limits ?? []);
    // Two swaps can land on the same exercise, or on one that is already there.
    if (used.has(key)) {
      if (used.has(wanted) || key === wanted) continue;
      key = wanted;
    }
    const exercise = find(key);
    used.add(key);
    // The goal only changes the big lifts. Small muscles do better with more reps either way.
    const range = exercise.mechanic === 'compound' && +sets >= 3 && +low < 12 ? RANGE[profile?.goal ?? 'muscle'] : null;
    const reps = range ?? [+low, +(high ?? low)];
    const item = {
      ...newItem(newId, exercise),
      eachSide: !!each,
      restSeconds: template.rest,
      sets: Array.from({ length: +sets }, () =>
        newSet(
          newId,
          timed || exercise.metricType === 'duration'
            ? { repsMin: null, repsMax: null, seconds: timed ? +low : 30 }
            : { repsMin: reps[0], repsMax: reps[1] },
        ),
      ),
    };
    const last = groups.at(-1);
    if (joined && last) {
      last.exercises.push(item);
      last.kind = last.exercises.length > 2 ? 'circuit' : 'superset';
    } else groups.push({ id: newId(), kind: 'single', colourIndex: groups.length % 3, exercises: [item] });
  }
  return {
    id: newId(),
    name: template.name,
    focus: template.focus,
    estimatedMinutes: null,
    sortOrder,
    archivedAt: null,
    groups,
  };
}

/** Weekdays count from Sunday as 0. */
export type Program = {
  id: string;
  name: string;
  detail: string;
  kit: Kit;
  levels: Level[];
  days: [weekday: number, template: string][];
};

export const PROGRAMS: Program[] = [
  {
    id: 'full-3',
    name: 'Full body, 3 days',
    detail: 'Every muscle three times a week. The simplest way to start and to keep progressing.',
    kit: 'gym',
    levels: ['new', 'some'],
    days: [
      [1, 'gym-full-a'],
      [3, 'gym-full-b'],
      [5, 'gym-full-a'],
    ],
  },
  {
    id: 'upper-lower-4',
    name: 'Upper and lower, 4 days',
    detail: 'Two upper and two lower days, with more sets for each muscle.',
    kit: 'gym',
    levels: ['some', 'years'],
    days: [
      [1, 'gym-upper'],
      [2, 'gym-lower'],
      [4, 'gym-upper'],
      [5, 'legs'],
    ],
  },
  {
    id: 'ppl-5',
    name: 'Push, pull, legs, 5 days',
    detail: 'Push, pull and legs, then an upper and a lower day.',
    kit: 'gym',
    levels: ['some', 'years'],
    days: [
      [1, 'push'],
      [2, 'pull'],
      [3, 'legs'],
      [5, 'gym-upper'],
      [6, 'gym-lower'],
    ],
  },
  {
    id: 'db-3',
    name: 'Dumbbells, 3 days',
    detail: 'Full body with a pair of dumbbells at home.',
    kit: 'dumbbells',
    levels: ['new', 'some', 'years'],
    days: [
      [1, 'db-full'],
      [3, 'db-full'],
      [5, 'db-full'],
    ],
  },
  {
    id: 'db-4',
    name: 'Dumbbells, 4 days',
    detail: 'Upper and lower days with dumbbells.',
    kit: 'dumbbells',
    levels: ['some', 'years'],
    days: [
      [1, 'db-upper'],
      [2, 'db-lower'],
      [4, 'db-upper'],
      [5, 'db-lower'],
    ],
  },
  {
    id: 'body-3',
    name: 'Bodyweight, 3 days',
    detail: 'No equipment, anywhere.',
    kit: 'none',
    levels: ['new', 'some', 'years'],
    days: [
      [1, 'hotel'],
      [3, 'express-body'],
      [5, 'hotel'],
    ],
  },
];

/** The programs that fit the answers, the best match first. */
export function recommend(profile: Profile): Program[] {
  const score = (p: Program) =>
    Math.abs(p.days.length - profile.days) * 2 +
    (p.levels.includes(profile.level) ? 0 : 3) +
    (p.days.length > profile.days ? 1 : 0);
  return PROGRAMS.filter((p) => p.kit === profile.kit).sort((a, b) => score(a) - score(b));
}

/** Builds up for `length - 1` weeks, then one lighter week. Effort is on the 1 to 10 scale. */
export function programWeeks(length: number): ProgramWeek[] {
  return Array.from({ length }, (_, i): ProgramWeek => {
    if (length > 1 && i === length - 1) return DELOAD;
    const part = length <= 2 ? 0 : i / (length - 2);
    return { kind: 'build', sets: 1, effort: Math.round((7 + part * 2) * 2) / 2 };
  });
}
/** About 40% fewer sets at the same weights. */
export const DELOAD: ProgramWeek = { kind: 'deload', sets: 0.6, effort: 6 };

type Run = { startsOn: DateKey; weeks: ProgramWeek[]; endedOn: DateKey | null };

/** The program week `date` falls in, or null outside the program. */
export function programWeek(run: Run, date: DateKey): { index: number; week: ProgramWeek } | null {
  const index = Math.floor((Date.parse(date) - Date.parse(run.startsOn)) / 86_400_000 / 7);
  if (index < 0 || index >= run.weeks.length || (run.endedOn != null && date > run.endedOn)) return null;
  return { index, week: run.weeks[index] };
}

/** The workout as this program week wants it. Weights and warm-ups stay. */
export function forWeek(workout: Workout, week: ProgramWeek): Workout {
  return workout.groups
    .filter((g) => g.kind !== 'warmup')
    .flatMap((g) => g.exercises)
    .reduce((w, item) => {
      const working = item.sets.filter((s) => s.setType !== 'warmup');
      const keep = new Set(working.slice(0, Math.max(1, Math.round(working.length * week.sets))).map((s) => s.id));
      return updateItem(w, item.id, {
        sets: item.sets
          .filter((s) => s.setType === 'warmup' || keep.has(s.id))
          .map((s) => (s.setType === 'warmup' || s.seconds != null ? s : { ...s, rpe: s.rpe ?? week.effort })),
      });
    }, workout);
}
