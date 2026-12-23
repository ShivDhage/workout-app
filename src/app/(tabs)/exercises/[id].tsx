import { useLocalSearchParams, useRouter } from 'expo-router';

import { ExerciseDetail } from '@/components/exercise-detail';
import { muscleNames } from '@/domain/muscles';
import { useExercises } from '@/state/data';
import { Button, Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const exercise = useExercises()?.get(id);
  if (!exercise) return null;
  return (
    <Screen contentContainerStyle={{ paddingBottom: 120 }}>
      <Text variant="title" accessibilityRole="header">
        {exercise.name}
      </Text>
      <Text quiet>
        {[muscleNames(exercise.primaryMuscles), exercise.equipment, exercise.mechanic, exercise.movementPattern]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <Panel>
        <ExerciseDetail exercise={exercise} />
      </Panel>
      <Button label="Progress and records" onPress={() => router.push(`/progress/${exercise.id}`)} />
      <Button label="Edit exercise" onPress={() => router.push(`/edit-exercise/${exercise.id}`)} />
    </Screen>
  );
}
