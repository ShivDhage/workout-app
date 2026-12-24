// Daily targets, totals and drinks.
import type { DateKey } from './dates';
import { addDays } from './dates';
import type { Intake, MealEntry, MealSlot, Nutrients } from './diary';
import { total } from './foods';
import type { WeightUnit } from './types';

/** Null fields have no target. */
export type Target = { [K in keyof Nutrients]: number | null };
export type NutritionPlan = {
  /** Every day, or only training days when `rest` is set. */
  training: Target;
  rest: Target | null;
  waterMl: number;
  supplements: Supplement[];
  /** Hours of the day for water reminders. Empty is off. */
  waterAt: number[];
};
export type Supplement = { id: string; name: string; dose: string; time: string | null };

export const NO_TARGET: Target = { kcal: null, protein: null, carbs: null, fat: null };
export const EMPTY_PLAN: NutritionPlan = {
  training: NO_TARGET,
  rest: null,
  waterMl: 2500,
  supplements: [],
  waterAt: [],
};

export const targetFor = (plan: NutritionPlan, trains: boolean): Target =>
  trains || !plan.rest ? plan.training : plan.rest;

/** Calories that the macros add up to: 4 per gram of protein and carbs, 9 per gram of fat. */
export const macroCalories = (t: Target) => (t.protein ?? 0) * 4 + (t.carbs ?? 0) * 4 + (t.fat ?? 0) * 9;

export const dayTotal = (meals: MealEntry[], date: DateKey): Nutrients =>
  total(meals.filter((m) => m.localDate === date));

/** Averages the days that have food logged, so a day off from logging does not count as fasting. */
export function averages(meals: MealEntry[], today: DateKey, days = 7): (Nutrients & { days: number }) | null {
  const from = addDays(today, -days);
  const recent = meals.filter((m) => m.localDate >= from && m.localDate < today);
  const logged = new Set(recent.map((m) => m.localDate)).size;
  if (logged === 0) return null;
  const sum = total(recent);
  const mean = (n: number) => Math.round(n / logged);
  return { kcal: mean(sum.kcal), protein: mean(sum.protein), carbs: mean(sum.carbs), fat: mean(sum.fat), days: logged };
}

export const WATER = 'water';
export const waterOn = (intakes: Intake[], date: DateKey) =>
  intakes.filter((i) => i.kind === WATER && i.localDate === date).reduce((sum, i) => sum + i.amount, 0);

const ML_PER_OZ = 29.5735;
/** Glass sizes and labels follow the weight unit: fl oz with pounds, ml with kilos. */
export const drinkSizes = (unit: WeightUnit) =>
  unit === 'lb' ? [8, 12, 16, 24].map((o) => o * ML_PER_OZ) : [200, 250, 330, 500];
export const formatDrink = (ml: number, unit: WeightUnit) =>
  unit === 'lb'
    ? `${Math.round(ml / ML_PER_OZ)} oz`
    : ml >= 1000
      ? `${Math.round(ml / 100) / 10} L`
      : `${Math.round(ml)} ml`;
export const drinkStep = (unit: WeightUnit) => (unit === 'lb' ? 8 * ML_PER_OZ : 250);

export const slotAt = (hour: number): MealSlot =>
  hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 17 ? 'snack' : hour < 22 ? 'dinner' : 'snack';

export const SLOT_NAMES: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
};
