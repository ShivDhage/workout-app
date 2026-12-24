// Gym arithmetic: plates on a bar, warm-up sets, interval timers and similar exercises.
import type { Exercise, WeightUnit } from './types';
import { roundTo } from './session';

export type PlateSet = { bar: number; plates: { weight: number; pairs: number }[] };

export const DEFAULT_PLATES: Record<WeightUnit, PlateSet> = {
  lb: {
    bar: 45,
    plates: [
      { weight: 45, pairs: 4 },
      { weight: 35, pairs: 1 },
      { weight: 25, pairs: 1 },
      { weight: 10, pairs: 2 },
      { weight: 5, pairs: 1 },
      { weight: 2.5, pairs: 1 },
    ],
  },
  kg: {
    bar: 20,
    plates: [
      { weight: 25, pairs: 3 },
      { weight: 20, pairs: 1 },
      { weight: 15, pairs: 1 },
      { weight: 10, pairs: 1 },
      { weight: 5, pairs: 1 },
      { weight: 2.5, pairs: 1 },
      { weight: 1.25, pairs: 1 },
    ],
  },
};

/**
 * Plates for one side, heaviest first, for the closest total that is not over the target. Tries every combination,
 * because taking the heaviest plate first can miss an exact match when plates are limited.
 */
export function platesFor(target: number, { bar, plates }: PlateSet): { side: number[]; total: number } {
  const goal = Math.round(((target - bar) / 2) * 100);
  if (goal <= 0) return { side: [], total: bar };
  let best = new Map<number, number[]>([[0, []]]);
  for (const { weight, pairs } of [...plates].sort((a, b) => b.weight - a.weight)) {
    const unit = Math.round(weight * 100);
    const next = new Map(best);
    for (const [sum, used] of best) {
      for (let n = 1; n <= pairs && sum + n * unit <= goal; n++) {
        const at = sum + n * unit;
        const combo = [...used, ...Array<number>(n).fill(weight)];
        const known = next.get(at);
        if (!known || combo.length < known.length) next.set(at, combo);
      }
    }
    best = next;
  }
  const reached = Math.max(...best.keys());
  return { side: best.get(reached)!, total: bar + (reached / 100) * 2 };
}

/** Lighter sets on the way to a working weight. Skips steps that round to the same load. */
export function warmupSets(working: number, step: number, bar = 0): { weight: number; reps: number }[] {
  const steps = [
    { part: 0.4, reps: 8 },
    { part: 0.6, reps: 5 },
    { part: 0.8, reps: 3 },
  ];
  const out: { weight: number; reps: number }[] = [];
  if (bar && working > bar * 1.5) out.push({ weight: bar, reps: 10 });
  for (const { part, reps } of steps) {
    const weight = Math.max(bar, roundTo(working * part, step));
    if (weight <= 0 || weight >= working || out.some((s) => s.weight >= weight)) continue;
    out.push({ weight, reps });
  }
  return out;
}

export type TimerMode = 'stopwatch' | 'emom' | 'tabata' | 'amrap';
export type TimerPlan = { work: number; rest: number; rounds: number };
export type TimerState = { phase: 'work' | 'rest' | 'done'; round: number; left: number };

/** Where an interval timer is after `elapsed` seconds. The last round has no rest after it. */
export function timerAt(plan: TimerPlan, elapsed: number): TimerState {
  const cycle = plan.work + plan.rest;
  const total = cycle * plan.rounds - plan.rest;
  if (elapsed >= total) return { phase: 'done', round: plan.rounds, left: 0 };
  const round = Math.floor(elapsed / cycle);
  const inside = elapsed - round * cycle;
  return inside < plan.work
    ? { phase: 'work', round: round + 1, left: plan.work - inside }
    : { phase: 'rest', round: round + 1, left: cycle - inside };
}

/** Stand-ins for an exercise: same main muscle and movement first, then what is trained alongside. */
export function similarExercises(
  target: Exercise,
  all: Exercise[],
  equipment: ReadonlySet<string> | null = null,
  limit = 8,
): Exercise[] {
  const main = new Set(target.primaryMuscles);
  return all
    .flatMap((e) => {
      if (e.id === target.id || (equipment && !equipment.has(e.equipment))) return [];
      const shared = e.primaryMuscles.filter((m) => main.has(m)).length;
      if (!shared) return [];
      let score = shared * 4;
      if (e.movementPattern === target.movementPattern) score += 4;
      if (e.mechanic === target.mechanic) score += 2;
      if (e.equipment === target.equipment) score += 1;
      if (e.metricType === target.metricType) score += 1;
      // Entries with written cues are the common ones.
      if (e.cues || e.isCustom) score += 3;
      score += e.secondaryMuscles.filter((m) => target.secondaryMuscles.includes(m)).length * 0.5;
      return [{ e, score }];
    })
    .sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name))
    .slice(0, limit)
    .map((x) => x.e);
}
