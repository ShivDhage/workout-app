import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import library from '@/data/library.json';
import { duplicateWorkout, emptyWorkout, exerciseCount } from '@/domain/builder';
import { estimateMinutes } from '@/domain/estimate';
import { mainMuscles, muscleNames } from '@/domain/muscles';
import { sampleWorkout } from '@/domain/sample';
import type { Exercise, Workout } from '@/domain/types';
import { ensurePhotos } from '@/platform/files';
import { showMenu } from '@/platform/menu';
import { newId, useExercises, useSetSetting, useSettings, useWorkoutActions, useWorkouts } from '@/state/data';
import { Button, IconButton, Screen, styles } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function WorkoutsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const settings = useSettings();
  const setSetting = useSetSetting();
  const actions = useWorkoutActions();
  const [showArchived, setShowArchived] = useState(false);
  if (!workouts || !exercises || !settings) return null;

  const live = workouts.filter((w) => !w.archivedAt);
  const archived = workouts.filter((w) => w.archivedAt);
  const nextOrder = Math.max(0, ...workouts.map((w) => w.sortOrder)) + 1;

  const createEmpty = async () => {
    const workout = emptyWorkout(newId, `Workout ${String.fromCharCode(65 + (workouts.length % 26))}`, nextOrder);
    await actions.save(workout);
    router.push(`/edit-workout/${workout.id}`);
  };

  const addSample = async () => {
    const byKey = new Map([...exercises.values()].map((e) => [e.sourceId, e]));
    const used: Exercise[] = [];
    const find = (key: string) => {
      const exercise = byKey.get(key)!;
      used.push(exercise);
      return exercise;
    };
    await actions.save(sampleWorkout(find, newId, nextOrder));
    await setSetting('onboarded', '1');
    // Fetch the sample's photos now, so they are there without a connection later.
    const withPhotos = new Set(library.exercises.filter((e) => e.hasPhotos).map((e) => e.key));
    for (const e of used) {
      if (e.sourceId && withPhotos.has(e.sourceId)) ensurePhotos(e.sourceId).catch(() => {});
    }
  };

  const menu = (workout: Workout) =>
    showMenu(workout.name, [
      { label: 'Edit', onPress: () => router.push(`/edit-workout/${workout.id}`) },
      { label: 'Duplicate', onPress: () => actions.save(duplicateWorkout(workout, newId, nextOrder)) },
      {
        label: workout.archivedAt ? 'Unarchive' : 'Archive',
        onPress: () =>
          actions.change(
            workout,
            { ...workout, archivedAt: workout.archivedAt ? null : new Date().toISOString() },
            workout.archivedAt ? `Restored ${workout.name}` : `Archived ${workout.name}`,
          ),
      },
      { label: 'Delete', destructive: true, onPress: () => actions.remove(workout) },
    ]);

  const card = (workout: Workout) => {
    const count = exerciseCount(workout);
    const muscles = mainMuscles(workout, exercises);
    const facts = [
      workout.focus,
      `${count.exercises} ${count.exercises === 1 ? 'exercise' : 'exercises'}${count.warmup ? ' + warm up' : ''}`,
      count.exercises || count.warmup
        ? `about ${workout.estimatedMinutes ?? estimateMinutes(workout, settings.restSeconds)} min`
        : '',
    ].filter(Boolean);
    return (
      <View
        key={workout.id}
        style={[styles.panel, { backgroundColor: colors.panel, flexDirection: 'row', alignItems: 'center' }]}>
        <Pressable
          accessibilityRole="button"
          style={{ flex: 1, gap: 2, minHeight: 56, justifyContent: 'center' }}
          onPress={() => router.push(`/workouts/${workout.id}`)}>
          <Text variant="heading">{workout.name}</Text>
          <Text variant="small" quiet>
            {facts.join(' · ')}
          </Text>
          {muscles.length > 0 && <Text variant="small">{muscleNames(muscles)}</Text>}
        </Pressable>
        <IconButton icon="more" label={`Options for ${workout.name}`} onPress={() => menu(workout)} />
      </View>
    );
  };

  return (
    <Screen contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 90 }}>
      <Text variant="title" accessibilityRole="header">
        Workouts
      </Text>
      {workouts.length === 0 && !settings.onboarded ? (
        <View style={{ gap: 12 }}>
          <Text>Start with a sample full body workout, or build your own.</Text>
          <Button kind="primary" label="Add sample Workout A" onPress={addSample} />
          <Button label="Start empty" onPress={() => setSetting('onboarded', '1')} />
        </View>
      ) : (
        <>
          {live.length === 0 && <Text quiet>No workouts yet. Tap New workout to build one.</Text>}
          {live.map(card)}
          <Button kind="primary" icon="plus" label="New workout" onPress={createEmpty} />
          {archived.length > 0 && (
            <Button
              label={showArchived ? 'Hide archived' : `Show archived (${archived.length})`}
              onPress={() => setShowArchived(!showArchived)}
            />
          )}
          {showArchived && archived.map(card)}
        </>
      )}
    </Screen>
  );
}
