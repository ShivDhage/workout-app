import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import library from '@/data/library.json';
import { localDate, WEEKDAYS } from '@/domain/dates';
import { duplicateWorkout, emptyWorkout, exerciseCount } from '@/domain/builder';
import { estimateMinutes } from '@/domain/estimate';
import { mainMuscles, muscleNames } from '@/domain/muscles';
import { sampleWorkout } from '@/domain/sample';
import { weekdayWorkouts } from '@/domain/schedule';
import type { Exercise, Workout } from '@/domain/types';
import { ensurePhotos } from '@/platform/files';
import { showMenu } from '@/platform/menu';
import { newId, useExercises, useSetSetting, useSettings, useWorkoutActions, useWorkouts } from '@/state/data';
import { useSchedule } from '@/state/schedule';
import { Button, Empty, Header, IconButton, Panel, Screen } from '@/ui/controls';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function WorkoutsScreen() {
  const router = useRouter();
  const schedule = useSchedule();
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
    const days = schedule
      ? ([null, 'A', 'B'] as const).flatMap((week) =>
          [1, 2, 3, 4, 5, 6, 0]
            .filter((d) => weekdayWorkouts(schedule.rules, d, localDate(), week).includes(workout.id))
            .map((d) => `${week ? `${week} · ` : ''}${WEEKDAYS[d].slice(0, 3)}`),
        )
      : [];
    const facts = [
      workout.focus,
      `${count.exercises} ${count.exercises === 1 ? 'exercise' : 'exercises'}${count.warmup ? ' + warm up' : ''}`,
      count.exercises || count.warmup
        ? `about ${workout.estimatedMinutes ?? estimateMinutes(workout, settings.restSeconds)} min`
        : '',
    ].filter(Boolean);
    return (
      <Panel key={workout.id} style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
        {/* One bar per block, in the same colours as the rail inside. */}
        <View aria-hidden style={{ flexDirection: 'row', height: 5, gap: 2 }}>
          {workout.groups.map((g) => (
            <View
              key={g.id}
              style={{
                flex: g.exercises.length,
                backgroundColor:
                  g.kind === 'warmup' ? colors.accent : colors.groups[g.colourIndex % colors.groups.length][0],
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', padding: 16, gap: 8 }}>
          <Press
            accessibilityRole="button"
            style={{ flex: 1, gap: 4 }}
            onPress={() => router.push(`/workouts/${workout.id}`)}>
            <Text variant="title">{workout.name}</Text>
            <Text variant="small" quiet>
              {facts.join(' · ')}
            </Text>
            {muscles.length > 0 && <Text variant="small">{muscleNames(muscles)}</Text>}
            {days.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 6 }}>
                {days.map((d) => (
                  <View
                    key={d}
                    style={{
                      backgroundColor: colors.accentSoft,
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 3,
                    }}>
                    <Text variant="label">{d}</Text>
                  </View>
                ))}
              </View>
            )}
          </Press>
          <IconButton icon="more" label={`Options for ${workout.name}`} onPress={() => menu(workout)} />
        </View>
      </Panel>
    );
  };

  const fresh = workouts.length === 0 && !settings.onboarded;
  return (
    <Screen tab>
      <Header title="Workouts">
        {!fresh && <IconButton kind="primary" icon="plus" label="New workout" onPress={createEmpty} />}
      </Header>
      {fresh ? (
        <Empty
          icon="dumbbell"
          title="Start your first workout"
          text="Start with a sample full body workout, or build your own.">
          <Button kind="primary" label="Add sample Workout A" onPress={addSample} />
          <Button icon="download" label="Import from text" onPress={() => router.push('/import')} />
          <Button label="Start empty" onPress={() => setSetting('onboarded', '1')} />
        </Empty>
      ) : (
        <>
          {live.length === 0 && (
            <Empty icon="dumbbell" title="No workouts yet" text="Build one from the exercise library.">
              <Button kind="primary" icon="plus" label="Build a workout" onPress={createEmpty} />
            </Empty>
          )}
          {live.map(card)}
          {live.length > 0 && (
            <Button icon="download" label="Import from text" onPress={() => router.push('/import')} />
          )}
          {archived.length > 0 && (
            <Button
              kind="plain"
              icon="box"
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
