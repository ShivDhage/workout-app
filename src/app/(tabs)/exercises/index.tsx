import { useRouter } from 'expo-router';

import { ExerciseList } from '@/components/exercise-list';
import { Header, IconButton } from '@/ui/controls';

export default function ExercisesScreen() {
  const router = useRouter();
  return (
    <ExerciseList
      tab
      onPick={(e) => router.push(`/exercises/${e.id}`)}
      header={
        <Header title="Exercises">
          <IconButton
            kind="primary"
            icon="plus"
            label="Create exercise"
            onPress={() => router.push('/edit-exercise/new')}
          />
        </Header>
      }
    />
  );
}
