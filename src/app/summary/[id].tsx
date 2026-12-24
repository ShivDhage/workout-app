import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { CoverFigure, CoverFill, coverOf } from '@/components/cover';
import { Tick } from '@/components/set-table';
import { formatClock, formatDate } from '@/domain/dates';
import { sessionRecords, type NewRecord } from '@/domain/records';
import { summary, updatedWorkout, workoutDiffers } from '@/domain/session';
import { weeklyTotals } from '@/domain/stats';
import { programWeek } from '@/domain/templates';
import { useEntries } from '@/state/diary';
import { formatNumber, fromKg } from '@/domain/units';
import type { WeightUnit } from '@/domain/types';
import { newId, useExercises, useSettings, useWorkoutActions, useWorkouts } from '@/state/data';
import { useSessions } from '@/state/session';
import { Button, ListGroup, ListRow, Screen, SectionTitle, Stats } from '@/ui/controls';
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
  const runs = useEntries('program_runs');
  const session = sessions?.find((s) => s.id === id);
  if (!session || !runs || !workouts || !exercises || !settings) return null;

  const totals = summary(session);
  const records = sessionRecords(session, sessions!, (x) => exercises.get(x)?.trackRecords ?? true);
  const workout = workouts.find((w) => w.id === session.workoutId);
  const updated = workout && updatedWorkout(workout, session, exercises, newId);
  // A lighter program week trims sets on purpose, so it is no reason to change the saved workout.
  const adjusted = runs.some((r) => (programWeek(r, session.localDate)?.week.sets ?? 1) !== 1);
  const week = weeklyTotals(sessions!, session.localDate, settings.weekStartsOn, 1)[0];
  const trained = session.exercises
    .filter((e) => e.group.kind !== 'warmup' && e.sets.some((x) => x.completedAt))
    .flatMap((e) => exercises.get(e.exerciseId)?.primaryMuscles ?? []);
  const facts = [
    { label: 'Duration', value: formatClock(totals.seconds) },
    { label: 'Exercises', value: `${totals.exercisesDone} of ${totals.exercisesTotal}` },
    { label: 'Sets', value: String(totals.sets) },
    {
      label: 'Volume',
      value: `${Math.round(fromKg(totals.volumeKg, settings.unit)).toLocaleString()} ${settings.unit}`,
    },
    ...(session.heart
      ? [
          { label: 'Average bpm', value: String(Math.round(session.heart.average)) },
          { label: 'Highest bpm', value: String(session.heart.max) },
        ]
      : []),
  ];

  return (
    <Screen>
      <View style={{ borderRadius: 30, borderCurve: 'continuous', overflow: 'hidden', padding: 22, gap: 14 }}>
        <CoverFill cover={workout ? coverOf(workout) : 0} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, gap: 8 }}>
            <Tick done size={48} />
            <Text variant="display" color="#FFFFFF" accessibilityRole="header">
              {session.name} done
            </Text>
            <Text color="#FFFFFFD9">
              {records.length
                ? `${records.length} ${records.length === 1 ? 'exercise' : 'exercises'} with a new record.`
                : `${formatDate(session.localDate)}. That’s ${week.days} ${week.days === 1 ? 'day' : 'days'} this week.`}
            </Text>
          </View>
          <CoverFigure muscles={trained} height={190} />
        </View>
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
                tint={colors.data.days}
                title={r.name}
                detail={r.found.map((f) => recordText(f, settings.unit)).join(' · ')}
              />
            ))}
          </ListGroup>
        </>
      )}
      {!adjusted && workout && updated && workoutDiffers(workout, updated) && (
        <Button
          icon="swap"
          label={`Update ${workout.name} with these changes`}
          onPress={() => actions.change(workout, updated, `Updated ${workout.name}`)}
        />
      )}
      <Button
        icon="body"
        label="Cool down"
        onPress={() =>
          router.push({ pathname: '/coach/mobility', params: { kind: 'cooldown', muscles: trained.join(',') } })
        }
      />
      <Button
        icon="share"
        label="Share"
        onPress={() => router.push({ pathname: '/story', params: { sessionId: session.id } })}
      />
      <Button kind="primary" label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
