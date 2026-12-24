import { randomUUID } from 'expo-crypto';

import { listExercises, listMedia } from '@/db/exercises';
import { readSettings, patchSetting, writeSetting } from '@/db/settings';
import { listWorkouts, saveWorkout, setWorkoutDeleted } from '@/db/workouts';
import { localDate, weekOf } from '@/domain/dates';
import { changeGoal, type GoalChange } from '@/domain/goal';
import { EMPTY_PLAN, type NutritionPlan } from '@/domain/nutrition';
import type { SetTarget } from '@/domain/stats';
import type { PlateSet } from '@/domain/tools';
import type { Profile } from '@/domain/templates';
import type { Equipment, Exercise, Muscle, WeightUnit, Workout } from '@/domain/types';
import type { ThemePreference } from '@/ui/theme';
import { useToast } from '@/ui/overlays';

import { useQuery, useStore } from './store';

export const newId = () => randomUUID();

/** All exercises by id, including deleted ones so old workouts keep their names. */
export function useExercises() {
  return useQuery('exercises', async (db) => {
    const all = await listExercises(db, true);
    return new Map(all.map((e) => [e.id, e]));
  });
}

export function useLibrary(): Exercise[] | undefined {
  return useQuery('library', (db) => listExercises(db));
}

export function useMedia(exerciseId: string) {
  return useQuery(`media:${exerciseId}`, (db) => listMedia(db, exerciseId));
}

export function useWorkouts() {
  return useQuery('workouts', listWorkouts);
}

export type Gym = {
  id: string;
  name: string;
  equipment: Equipment[];
  plates: Partial<Record<WeightUnit, PlateSet>>;
};

export type Settings = {
  theme: ThemePreference;
  unit: WeightUnit;
  restSeconds: number;
  onboarded: boolean;
  weekStartsOn: 0 | 1;
  /** Workouts a week. Null follows the schedule. */
  weeklyGoal: number | null;
  /** Every weekly goal so far, with the week it began. */
  goals: GoalChange[];
  /** First days of weeks off, which do not break a streak. */
  frozenWeeks: ReadonlySet<string>;
  /** Weekly set ranges the owner has changed. */
  targets: Partial<Record<Muscle, SetTarget>>;
  plates: Partial<Record<WeightUnit, PlateSet>>;
  /** Asks for effort after each set, as RPE or as reps in reserve. */
  effort: 'off' | 'rpe' | 'rir';
  timerSound: boolean;
  /** Suggests the next weight while logging. */
  suggestions: boolean;
  /** Fatigue advice stays away until this day. */
  fatigueSnoozed: string | null;
  nutrition: NutritionPlan;
  /** Answers from the setup questions. */
  profile: Profile | null;
  gyms: Gym[];
  /** Where the owner trains now. Limits suggestions to what is there, and brings its plates. */
  gym: Gym | null;
};

/** A setting stored as JSON, or the fallback when it is missing or damaged. */
export function json<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export function useSettings(): Settings | undefined {
  const raw = useQuery('settings', readSettings);
  if (!raw) return undefined;
  const gyms = json<Gym[]>(raw.gyms, []);
  const gym = gyms.find((g) => g.id === raw.gym) ?? null;
  return {
    suggestions: raw.suggestions !== '0',
    profile: json<Profile | null>(raw.profile, null),
    fatigueSnoozed: raw.fatigue_snoozed || null,
    nutrition: { ...EMPTY_PLAN, ...json<Partial<NutritionPlan>>(raw.nutrition, {}) },
    gyms,
    gym,
    theme: (raw.theme as ThemePreference) ?? 'dark',
    unit: (raw.unit as WeightUnit) ?? 'lb',
    restSeconds: Number(raw.rest_seconds ?? 90),
    onboarded: raw.onboarded === '1',
    weekStartsOn: raw.week_starts_on === '0' ? 0 : 1,
    weeklyGoal: raw.weekly_goal ? Number(raw.weekly_goal) : null,
    goals: json(raw.weekly_goal_log, [{ from: '0000-01-01', goal: raw.weekly_goal ? Number(raw.weekly_goal) : null }]),
    targets: json(raw.volume_targets, {}),
    plates: { ...json(raw.plates, {}), ...gym?.plates },
    effort: (raw.effort as Settings['effort']) ?? 'off',
    timerSound: raw.timer_sound !== '0',
    frozenWeeks: new Set((raw.frozen_weeks ?? '').split(',').filter(Boolean)),
  };
}

/** One setting as stored, for features that keep their own format. */
export const useSettingText = (key: string) => useQuery('settings', readSettings)?.[key];

export function useSetSetting() {
  const { write } = useStore();
  return (key: string, value: string) => write((db) => writeSetting(db, key, value, newId()));
}

/** Null follows the schedule. */
export function useSetWeeklyGoal() {
  const { write } = useStore();
  return (goal: number | null) =>
    write(async (db) => {
      const raw = await readSettings(db);
      const week = weekOf(localDate(), raw.week_starts_on === '0' ? 0 : 1)[0];
      const before = raw.weekly_goal ? Number(raw.weekly_goal) : null;
      const log = changeGoal(json<GoalChange[]>(raw.weekly_goal_log, []), before, goal, week);
      await writeSetting(db, 'weekly_goal_log', JSON.stringify(log), newId());
      await writeSetting(db, 'weekly_goal', goal ? String(goal) : '', newId());
    });
}

/** Changes a JSON setting from its stored value, so two quick edits both count. */
export function useUpdateSetting<T>(key: string, fallback: T) {
  const { write } = useStore();
  return (change: (value: T) => T) =>
    write(async (db) => {
      const stored = json<T>((await readSettings(db))[key], fallback);
      await writeSetting(db, key, JSON.stringify(change(stored)), newId());
    });
}

export function usePatchSetting() {
  const { write } = useStore();
  return (key: string, patch: object) => write((db) => patchSetting(db, key, patch, newId()));
}

export function useWorkoutActions() {
  const { write } = useStore();
  const toast = useToast();
  const save = (workout: Workout) => write((db) => saveWorkout(db, workout));
  return {
    save,
    /** Saves a change and offers to put the previous version back. */
    change(before: Workout, after: Workout, message: string) {
      save(after);
      toast({ message, undo: () => save(before) });
    },
    remove(workout: Workout) {
      write((db) => setWorkoutDeleted(db, workout.id, true));
      toast({
        message: `Deleted ${workout.name}`,
        undo: () => write((db) => setWorkoutDeleted(db, workout.id, false)),
      });
    },
  };
}
