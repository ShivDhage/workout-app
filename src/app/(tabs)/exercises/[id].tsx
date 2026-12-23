import { useLocalSearchParams, useRouter } from 'expo-router';

import { ExerciseDetail } from '@/components/exercise-detail';
import { muscleNames } from '@/domain/muscles';
import { useExercises } from '@/state/data';
import { Header, ListGroup, ListRow, Panel, Screen } from '@/ui/controls';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const exercise = useExercises()?.get(id);
  if (!exercise) return null;
  return (
    <Screen contentContainerStyle={{ paddingBottom: 120 }}>
      <Header
        eyebrow={muscleNames(exercise.primaryMuscles)}
        title={exercise.name}
        subtitle={[exercise.equipment, exercise.mechanic, exercise.movementPattern]
          .filter((fact) => fact && fact !== 'other')
          .join(' · ')
          .replace(/^./, (c) => c.toUpperCase())}
      />
      <Panel>
        <ExerciseDetail exercise={exercise} />
      </Panel>
      <ListGroup>
        <ListRow icon="chart" title="Progress and records" onPress={() => router.push(`/progress/${exercise.id}`)} />
        <ListRow icon="edit" title="Edit exercise" onPress={() => router.push(`/edit-exercise/${exercise.id}`)} />
      </ListGroup>
    </Screen>
  );
}
