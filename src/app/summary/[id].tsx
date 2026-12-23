import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { formatClock } from '@/domain/dates';
import { sessionRecords, type NewRecord } from '@/domain/records';
import { summary, updatedWorkout, workoutDiffers } from '@/domain/session';
import { formatNumber, fromKg } from '@/domain/units';
import type { WeightUnit } from '@/domain/types';
import { newId, useExercises, useSettings, useWorkoutActions, useWorkouts } from '@/state/data';
import { useSessions } from '@/state/session';
import { Button, ListGroup, ListRow, Screen, SectionTitle, Stats } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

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
  const { colors } = useTheme();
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
    { label: 'Duration', value: formatClock(totals.seconds) },
    { label: 'Exercises', value: `${totals.exercisesDone} of ${totals.exercisesTotal}` },
    { label: 'Sets', value: String(totals.sets) },
    {
      label: 'Volume',
      value: `${Math.round(fromKg(totals.volumeKg, settings.unit)).toLocaleString()} ${settings.unit}`,
    },
  ];

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 12 }}>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="check" color="#FFFFFF" size={40} />
        </View>
        <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
          {session.name} done
        </Text>
      </View>
      <Stats items={facts} />
      {records.length > 0 && (
        <>
          <SectionTitle title="New records" />
          <ListGroup>
            {records.map((r) => (
              <ListRow
                key={r.name}
                icon="trophy"
                tint={colors.groups[0][0]}
                title={r.name}
                detail={r.found.map((f) => recordText(f, settings.unit)).join(' · ')}
              />
            ))}
          </ListGroup>
        </>
      )}
      {workout && updated && workoutDiffers(workout, updated) && (
        <Button
          icon="swap"
          label={`Update ${workout.name} with these changes`}
          onPress={() => actions.change(workout, updated, `Updated ${workout.name}`)}
        />
      )}
      <Button
        icon="share"
        label="Share"
        onPress={() => router.push({ pathname: '/story', params: { sessionId: session.id } })}
      />
      <Button kind="primary" label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
