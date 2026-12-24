import type { Equipment, Exercise, Mechanic, MovementPattern, Muscle } from './types';

export type ExerciseFilters = {
  muscle?: Muscle;
  equipment?: Equipment;
  pattern?: MovementPattern;
  mechanic?: Mechanic;
  /** Only what a gym has. */
  gym?: Equipment[];
};

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bdb\b/g, 'dumbbell')
    .replace(/\bbb\b/g, 'barbell')
    .trim();

/** Every word must appear in the name or an alias. Names that start with the query come first. */
export function searchExercises(all: Exercise[], query: string, filters: ExerciseFilters = {}): Exercise[] {
  const wanted = normalise(query);
  const words = wanted.split(' ').filter(Boolean);
  const scored: { exercise: Exercise; score: number }[] = [];
  for (const exercise of all) {
    if (filters.muscle && !exercise.primaryMuscles.includes(filters.muscle)) continue;
    if (filters.equipment && exercise.equipment !== filters.equipment) continue;
    if (filters.gym && !filters.gym.includes(exercise.equipment)) continue;
    if (filters.pattern && exercise.movementPattern !== filters.pattern) continue;
    if (filters.mechanic && exercise.mechanic !== filters.mechanic) continue;
    const names = [exercise.name, ...exercise.aliases].map(normalise);
    const matches = names.filter((name) => words.every((word) => name.includes(word)));
    if (words.length > 0 && matches.length === 0) continue;
    let score = 3;
    if (words.length > 0 && matches.some((name) => name === wanted)) score = 0;
    else if (words.length > 0 && matches.some((name) => name.startsWith(wanted))) score = 1;
    else if (exercise.cues || exercise.isCustom) score = 2;
    scored.push({ exercise, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.exercise.name.localeCompare(b.exercise.name))
    .map((entry) => entry.exercise);
}
