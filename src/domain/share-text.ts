// A workout as text that the import reads back, so a QR code needs no server.
import type { Exercise, PlannedSet, Workout } from './types';

const bracket = (text: string) => `[${text}]`;

function repsText(s: Pick<PlannedSet, 'repsMin' | 'repsMax' | 'seconds'>): string {
  if (s.seconds != null) return s.seconds % 60 ? `${s.seconds} sec` : `${s.seconds / 60} min`;
  if (s.repsMin === 0 && s.repsMax == null) return 'max';
  if (s.repsMax == null) return s.repsMin == null ? '' : `${s.repsMin}+`;
  return s.repsMin == null || s.repsMin === s.repsMax ? String(s.repsMax) : `${s.repsMin}-${s.repsMax}`;
}

function setsText(sets: Omit<PlannedSet, 'id'>[], eachSide: boolean): string {
  const reps = sets.map(repsText);
  const side = eachSide ? ' each side' : '';
  if (!sets.length || reps.every((r) => !r)) return '';
  const same = reps.every((r) => r === reps[0]);
  return ` ${bracket(String(sets.length))}${bracket((same ? reps[0] : reps.join(',')) + side)}`;
}

/** Keeps exercises, order, supersets, sets, reps and alternates. Weights stay private. */
export function workoutText(workout: Workout, exercises: Map<string, Exercise>): string {
  const name = (id: string) => (exercises.get(id)?.name ?? 'Exercise').replace(/[[\]\n]/g, ' ');
  const lines = [`# ${workout.name.replace(/\n/g, ' ')}`];
  for (const group of workout.groups) {
    group.exercises.forEach((item, i) => {
      const lead = group.kind === 'warmup' ? 'Warm up: ' : i > 0 ? '+ ' : '';
      const parts = [
        name(item.exerciseId) + setsText(item.sets, item.eachSide),
        ...(item.alternates ?? []).map((a) => name(a.exerciseId) + setsText(a.sets, a.eachSide)),
      ];
      lines.push(lead + parts.join(' or '));
    });
  }
  return lines.join('\n');
}

/** What a QR code can hold at the lowest error correction, with room to spare for scanning. */
export const QR_LIMIT = 1800;
