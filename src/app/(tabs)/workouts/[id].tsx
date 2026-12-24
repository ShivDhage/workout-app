import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { Cover, CoverButton, coverMuscles, coverOf } from '@/components/cover';
import { WorkoutRail } from '@/components/workout-card';
import { exerciseCount } from '@/domain/builder';
import { useSessionActions } from '@/state/session';
import { estimateMinutes } from '@/domain/estimate';
import { useExercises, useSettings, useWorkouts } from '@/state/data';
import { Button, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const settings = useSettings();
  const sessions = useSessionActions();
  if (!workouts || !exercises || !settings) return null;
  const workout = workouts.find((w) => w.id === id);
  if (!workout)
    return (
      <Screen>
        <Text quiet>This workout was deleted.</Text>
      </Screen>
    );

  const count = exerciseCount(workout);
  const edit = () => router.push(`/edit-workout/${workout.id}`);
  return (
    <Screen contentContainerStyle={{ paddingBottom: 120 }}>
      <Stack.Screen options={{ title: '' }} />
      <Cover
        cover={coverOf(workout)}
        muscles={coverMuscles(workout, exercises)}
        eyebrow="Workout"
        title={workout.name}
        facts={[
          { icon: 'flame', text: workout.focus },
          { icon: 'dumbbell', text: `${count.exercises} exercises${count.warmup ? ' + warm up' : ''}` },
          {
            icon: 'clock',
            text: `about ${workout.estimatedMinutes ?? estimateMinutes(workout, settings.restSeconds)} min`,
          },
        ]}>
        {workout.groups.length > 0 && (
          <CoverButton
            icon="play"
            label="Start workout"
            onPress={async () => {
              await sessions.start(workout);
              router.push('/session');
            }}
          />
        )}
      </Cover>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          grow
          icon="share"
          label="Share"
          onPress={() => router.push({ pathname: '/story', params: { workoutId: workout.id } })}
        />
        <Button grow icon="edit" label="Edit workout" onPress={edit} />
      </View>
      {workout.groups.length === 0 && <Text quiet>This workout is empty. Tap Edit workout to add exercises.</Text>}
      <WorkoutRail workout={workout} exercises={exercises} />
    </Screen>
  );
}
