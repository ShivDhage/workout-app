import { useLocalSearchParams, useRouter } from 'expo-router';

import { ExerciseList } from '@/components/exercise-list';
import { addExercise } from '@/domain/builder';
import type { Exercise } from '@/domain/types';
import { ensurePhotos } from '@/platform/files';
import { newId, useWorkoutActions, useWorkouts } from '@/state/data';
import { Button } from '@/ui/controls';

export default function PickExerciseScreen() {
  const { workoutId, warmup } = useLocalSearchParams<{ workoutId: string; warmup: string }>();
  const router = useRouter();
  const workouts = useWorkouts();
  const actions = useWorkoutActions();
  const workout = workouts?.find((w) => w.id === workoutId);

  const pick = async (exercise: Exercise) => {
    if (!workout) return;
    await actions.save(addExercise(workout, exercise, newId, warmup === '1'));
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
