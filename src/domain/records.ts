import { toKg } from './units';
import type { SetType, WeightUnit } from './types';

export type LoggedSet = {
  setType: SetType;
  weight: number | null;
  unit: WeightUnit | null;
  reps: number | null;
  completedAt: string | null;
};

export type Records = {
  heaviestKg: number;
  oneRepMaxKg: number;
  setVolumeKg: number;
  /** weight in kg (rounded) to most reps */
  repsAt: Map<string, number>;
};

export const weightKg = (set: Pick<LoggedSet, 'weight' | 'unit'>) =>
  set.weight == null ? 0 : toKg(set.weight, set.unit ?? 'kg');

/** Epley. Only sets of 1 to 12 reps give an estimate; a single rep is the weight itself. */
export function oneRepMax(weight: number, reps: number): number | null {
  if (reps < 1 || reps > 12 || weight <= 0) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

const counts = (set: LoggedSet) => set.completedAt != null && set.setType === 'working' && (set.reps ?? 0) > 0;
const bucket = (kg: number) => kg.toFixed(2);

export function records(sets: LoggedSet[]): Records {
  const best: Records = { heaviestKg: 0, oneRepMaxKg: 0, setVolumeKg: 0, repsAt: new Map() };
  for (const set of sets.filter(counts)) {
    const kg = weightKg(set);
    const reps = set.reps!;
    best.heaviestKg = Math.max(best.heaviestKg, kg);
    best.oneRepMaxKg = Math.max(best.oneRepMaxKg, oneRepMax(kg, reps) ?? 0);
    best.setVolumeKg = Math.max(best.setVolumeKg, kg * reps);
    best.repsAt.set(bucket(kg), Math.max(best.repsAt.get(bucket(kg)) ?? 0, reps));
  }
  return best;
}

export type NewRecord =
  { kind: 'heaviest' | 'oneRepMax' | 'setVolume'; valueKg: number } | { kind: 'reps'; valueKg: number; reps: number };

/** What `current` beats. With no earlier history nothing is called a record. */
export function newRecords(current: LoggedSet[], earlier: LoggedSet[]): NewRecord[] {
  if (!earlier.some(counts)) return [];
  const before = records(earlier);
  const now = records(current);
  const out: NewRecord[] = [];
  const beats = (a: number, b: number) => a > b + 0.001;
  if (beats(now.heaviestKg, before.heaviestKg)) out.push({ kind: 'heaviest', valueKg: now.heaviestKg });
  if (beats(now.oneRepMaxKg, before.oneRepMaxKg)) out.push({ kind: 'oneRepMax', valueKg: now.oneRepMaxKg });
  if (beats(now.setVolumeKg, before.setVolumeKg)) out.push({ kind: 'setVolume', valueKg: now.setVolumeKg });
  for (const [key, reps] of now.repsAt) {
    const old = before.repsAt.get(key);
    if (old != null && reps > old) out.push({ kind: 'reps', valueKg: Number(key), reps });
  }
  return out;
}

type Logged = {
  id: string;
  startedAt: string;
  exercises: { exerciseId: string; name: string; sets: LoggedSet[] }[];
};

/** Records set in one session, compared with everything logged before it. */
export function sessionRecords(session: Logged, all: Logged[], tracked: (exerciseId: string) => boolean) {
  const earlier = all.filter((s) => s.id !== session.id && s.startedAt < session.startedAt);
  return session.exercises.flatMap((e) => {
    if (!tracked(e.exerciseId)) return [];
    const before = earlier.flatMap((s) =>
      s.exercises.filter((x) => x.exerciseId === e.exerciseId).flatMap((x) => x.sets),
    );
    const found = newRecords(e.sets, before);
    return found.length ? [{ name: e.name, found }] : [];
  });
}
