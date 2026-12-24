import type { PlannedSet, WorkoutExercise } from './types';

export function formatDuration(seconds: number): string {
  if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60} min`;
  if (seconds > 90) return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
  return `${seconds} s`;
}

function setLabel(set: PlannedSet): string {
  if (set.seconds != null) return formatDuration(set.seconds);
  // No target at all. Nothing is shown rather than a made-up number.
  if (set.repsMin == null && set.repsMax == null) return '';
  // At least none, with no top: as many as you can.
  if (set.repsMin === 0 && set.repsMax == null) return 'max';
  if (set.repsMin != null && set.repsMax != null && set.repsMin !== set.repsMax) {
    return `${set.repsMin}–${set.repsMax}`;
  }
  if (set.repsMax == null) return `${set.repsMin}+`;
  return String(set.repsMin ?? set.repsMax);
}

/** "4 × 6", "4 × 6 each side", "12, 10, 8" or "5 min". Empty when no reps or time were given. */
export function summariseSets(item: Pick<WorkoutExercise, 'sets' | 'eachSide'>): string {
  const labels = item.sets.map(setLabel);
  if (labels.length === 0) return 'No sets yet';
  if (labels.every((label) => label === '')) return item.eachSide ? 'each side' : '';
  const allSame = labels.every((label) => label === labels[0]);
  let text: string;
  if (!allSame) text = labels.map((label) => label || '–').join(', ');
  else if (labels.length === 1 && item.sets[0].seconds != null) text = labels[0];
  else text = `${labels.length} × ${labels[0]}`;
  return item.eachSide ? `${text} each side` : text;
}
