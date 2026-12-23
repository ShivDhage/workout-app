import { useLocalSearchParams, useRouter } from 'expo-router';

import { ExerciseList } from '@/components/exercise-list';
import { addExercise } from '@/domain/builder';
import type { Exercise } from '@/domain/types';
import { ensurePhotos } from '@/platform/files';
import { newId, useWorkoutActions, useWorkouts } from '@/state/data';
import { useSessionActions } from '@/state/session';
import { Button } from '@/ui/controls';

/** Picks for a saved workout (workoutId) or for the running one (sessionId, with swap to replace). */
export default function PickExerciseScreen() {
  const { workoutId, warmup, sessionId, swap } = useLocalSearchParams<{
    workoutId?: string;
    warmup?: string;
    sessionId?: string;
    swap?: string;
  }>();
  const router = useRouter();
  const workouts = useWorkouts();
  const actions = useWorkoutActions();
  const sessions = useSessionActions();
  const workout = workouts?.find((w) => w.id === workoutId);

  const pick = async (exercise: Exercise) => {
    if (sessionId && swap) await sessions.swapExercise(sessionId, swap, exercise);
    else if (sessionId) await sessions.addExercise(sessionId, exercise);
    else if (workout) await actions.save(addExercise(workout, exercise, newId, warmup === '1'));
    else return;
    if (exercise.sourceId && !exercise.sourceId.startsWith('custom:')) ensurePhotos(exercise.sourceId).catch(() => {});
    router.back();
  };

  return (
    <ExerciseList
      onPick={pick}
      header={<Button icon="plus" label="Create a new exercise" onPress={() => router.push('/edit-exercise/new')} />}
    />
  );
}
