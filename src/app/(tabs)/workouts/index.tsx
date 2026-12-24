import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoverFigure, CoverFill, coverMuscles, coverOf } from '@/components/cover';
import library from '@/data/library.json';
import { WEEKDAYS } from '@/domain/dates';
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
import { useSessionActions } from '@/state/session';
import { useToday } from '@/state/today';
import { Button, Empty, Header, IconButton, Screen } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';

export default function WorkoutsScreen() {
  const today = useToday();
  const router = useRouter();
  const schedule = useSchedule();
  const sessions = useSessionActions();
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

  const add = () =>
    showMenu('New workout', [
      { label: 'Build your own', onPress: createEmpty },
      { label: 'Describe it', onPress: () => router.push('/coach/request') },
      { label: 'Quick start', onPress: () => router.push('/coach/quick') },
      { label: 'Start a program', onPress: () => router.push('/coach/programs') },
      { label: 'Import from text', onPress: () => router.push('/import') },
      { label: 'Scan a code', onPress: () => router.push('/qr/scan') },
    ]);

  const menu = (workout: Workout) =>
    showMenu(workout.name, [
      { label: 'Edit', onPress: () => router.push(`/edit-workout/${workout.id}`) },
      { label: 'Show as a code', onPress: () => router.push(`/qr/${workout.id}`) },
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
            .filter((d) => weekdayWorkouts(schedule.rules, d, today, week).includes(workout.id))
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
    const trains = coverMuscles(workout, exercises);
    return (
      <View key={workout.id} style={styles.card}>
        <CoverFill cover={coverOf(workout)} />
        <Press
          accessibilityRole="button"
          accessibilityLabel={[workout.name, ...facts].join(', ')}
          style={styles.open}
          onPress={() => router.push(`/workouts/${workout.id}`)}>
          <View style={{ flex: 1, gap: 6, paddingVertical: 18 }}>
            <Text variant="title" color="#FFFFFF">
              {workout.name}
            </Text>
            <Text variant="small" color="#FFFFFFD9">
              {facts.join(' · ')}
            </Text>
            {muscles.length > 0 && (
              <Text variant="label" color="#FFFFFF">
                {muscleNames(muscles)}
              </Text>
            )}
            {days.length > 0 && (
              <View style={styles.days}>
                {days.map((d) => (
                  <View key={d} style={styles.dayChip}>
                    <Text variant="label" color="#FFFFFF">
                      {d}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
          <CoverFigure muscles={trains} height={150} />
        </Press>
        <View style={styles.side}>
          <Press
            accessibilityRole="button"
            accessibilityLabel={`Options for ${workout.name}`}
            onPress={() => menu(workout)}
            style={styles.round}>
            <Icon name="more" color="#FFFFFF" size={22} />
          </Press>
          {workout.groups.length > 0 && !workout.archivedAt && (
            <Press
              accessibilityRole="button"
              accessibilityLabel={`Start ${workout.name}`}
              onPress={async () => {
                await sessions.start(workout);
                router.push('/session');
              }}
              style={[styles.round, { backgroundColor: '#FFFFFF' }]}>
              <Icon name="play" color="#16151B" size={20} />
            </Press>
          )}
        </View>
      </View>
    );
  };

  const fresh = workouts.length === 0 && !settings.onboarded;
  return (
    <Screen tab>
      <Header title="Workouts">
        {!fresh && <IconButton kind="primary" icon="plus" label="New workout" onPress={add} />}
      </Header>
      {fresh ? (
        <Empty
          icon="dumbbell"
          title="Start your first workout"
          text="Start with a sample full body workout, or build your own.">
          <Button
            kind="primary"
            icon="target"
            label="Find a program for me"
            onPress={() => router.push('/coach/setup')}
          />
          <Button label="Add sample Workout A" onPress={addSample} />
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
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button grow icon="bolt" label="Quick start" onPress={() => router.push('/coach/quick')} />
              <Button grow icon="layers" label="Programs" onPress={() => router.push('/coach/programs')} />
            </View>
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

const styles = StyleSheet.create({
  card: { borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', flexDirection: 'row' },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 18 },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 6 },
  dayChip: { backgroundColor: '#00000047', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  side: { padding: 12, justifyContent: 'space-between', gap: 12 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
