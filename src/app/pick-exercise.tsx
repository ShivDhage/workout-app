import { useLocalSearchParams, useRouter } from 'expo-router';

import { ExerciseList } from '@/components/exercise-list';
import { Thumb } from '@/components/thumb';
import { muscleNames } from '@/domain/muscles';
import { similarExercises } from '@/domain/tools';
import { addAlternate, addExercise, updateItem } from '@/domain/builder';
import type { Exercise } from '@/domain/types';
import { ensurePhotos } from '@/platform/files';
import { newId, useExercises, useLibrary, useSettings, useWorkoutActions, useWorkouts } from '@/state/data';
import { useActiveSession, useSessionActions } from '@/state/session';
import { Button, ListGroup, ListRow, SectionTitle } from '@/ui/controls';

/** Picks for a saved workout (workoutId) or for the running one (sessionId, with swap to replace). */
export default function PickExerciseScreen() {
  const { workoutId, warmup, sessionId, swap, alternateFor } = useLocalSearchParams<{
    alternateFor?: string;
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

  const session = useActiveSession();
  const library = useLibrary();
  const exercises = useExercises();
  const settings = useSettings();
  // Swapping, or adding an alternate, starts from exercises that do the same job.
  const targetId = swap
    ? session?.exercises.find((e) => e.id === swap)?.exerciseId
    : workout?.groups.flatMap((g) => g.exercises).find((e) => e.id === alternateFor)?.exerciseId;
  const target = targetId ? exercises?.get(targetId) : undefined;
  const similar =
    target && library
      ? similarExercises(target, library, settings?.gym ? new Set(settings.gym.equipment) : null, 6)
      : [];

  const pick = async (exercise: Exercise) => {
    if (sessionId && swap) await sessions.swapExercise(sessionId, swap, exercise);
    else if (sessionId) await sessions.addExercise(sessionId, exercise);
    else if (workout && alternateFor) {
      const item = workout.groups.flatMap((g) => g.exercises).find((e) => e.id === alternateFor);
      if (item) await actions.save(updateItem(workout, item.id, addAlternate(item, exercise, newId)));
    } else if (workout) await actions.save(addExercise(workout, exercise, newId, warmup === '1'));
    else return;
    if (exercise.sourceId && !exercise.sourceId.startsWith('custom:')) ensurePhotos(exercise.sourceId).catch(() => {});
    router.back();
  };

  return (
    <ExerciseList
      onPick={pick}
      header={
        <>
          <Button icon="plus" label="Create a new exercise" onPress={() => router.push('/edit-exercise/new')} />
          {similar.length > 0 && (
            <>
              <SectionTitle title="Close matches" note={`Same muscle and movement as ${target!.name}`} />
              <ListGroup>
                {similar.map((e) => (
                  <ListRow
                    key={e.id}
                    leading={<Thumb exercise={e} />}
                    title={e.name}
                    detail={[muscleNames(e.primaryMuscles), e.equipment].join(' · ')}
                    onPress={() => pick(e)}
                  />
                ))}
              </ListGroup>
              <SectionTitle title="All exercises" />
            </>
          )}
        </>
      }
    />
  );
}
