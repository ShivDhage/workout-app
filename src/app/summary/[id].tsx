import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { formatClock } from '@/domain/dates';
import { sessionRecords, type NewRecord } from '@/domain/records';
import { summary, updatedWorkout, workoutDiffers } from '@/domain/session';
import { formatNumber, fromKg } from '@/domain/units';
import type { WeightUnit } from '@/domain/types';
import { newId, useExercises, useSettings, useWorkoutActions, useWorkouts } from '@/state/data';
import { useSessions } from '@/state/session';
import { Button, Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

function recordText(record: NewRecord, unit: WeightUnit) {
  const value = `${formatNumber(Math.round(fromKg(record.valueKg, unit) * 10) / 10)} ${unit}`;
  if (record.kind === 'heaviest') return `Heaviest weight: ${value}`;
  if (record.kind === 'oneRepMax') return `Best estimated one-rep max: ${value}`;
  if (record.kind === 'setVolume') return `Highest set volume: ${value}`;
  return 'reps' in record ? `${record.reps} reps at ${value}` : value;
}

export default function SummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const sessions = useSessions();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const settings = useSettings();
  const actions = useWorkoutActions();
  const session = sessions?.find((s) => s.id === id);
  if (!session || !workouts || !exercises || !settings) return null;

  const totals = summary(session);
  const records = sessionRecords(session, sessions!, (x) => exercises.get(x)?.trackRecords ?? true);
  const workout = workouts.find((w) => w.id === session.workoutId);
  const updated = workout && updatedWorkout(workout, session, exercises, newId);
  const facts = [
    ['Duration', formatClock(totals.seconds)],
    ['Exercises', `${totals.exercisesDone} of ${totals.exercisesTotal}`],
    ['Sets', String(totals.sets)],
    ['Volume', `${Math.round(fromKg(totals.volumeKg, settings.unit)).toLocaleString()} ${settings.unit}`],
  ];

  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">
        {session.name} done
      </Text>
      <Panel>
        {facts.map(([label, value]) => (
          <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text quiet>{label}</Text>
            <Text variant="number">{value}</Text>
          </View>
        ))}
      </Panel>
      {records.length > 0 && (
        <Panel>
          <Text variant="heading">New records</Text>
          {records.map((r) => (
            <View key={r.name}>
              <Text variant="name">{r.name}</Text>
              {r.found.map((f, i) => (
                <Text key={i} variant="small">
                  {recordText(f, settings.unit)}
                </Text>
              ))}
            </View>
          ))}
        </Panel>
      )}
      {workout && updated && workoutDiffers(workout, updated) && (
        <Button
          label={`Update ${workout.name} with these changes`}
          onPress={() => actions.change(workout, updated, `Updated ${workout.name}`)}
        />
      )}
      <Button label="Share" onPress={() => router.push({ pathname: '/story', params: { sessionId: session.id } })} />
      <Button kind="primary" label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
