import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { ProgressChart } from '@/components/progress-chart';
import { formatDate } from '@/domain/dates';
import { exerciseHistory, progressPoints } from '@/domain/progress';
import { records } from '@/domain/records';
import { formatDuration } from '@/domain/summary';
import { formatNumber, fromKg } from '@/domain/units';
import { useExercises, useSettings } from '@/state/data';
import { useSessions } from '@/state/session';
import { Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';
import { TOUCH } from '@/ui/theme';

export default function ProgressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const sessions = useSessions();
  const exercise = useExercises()?.get(id);
  const settings = useSettings();
  if (!sessions || !exercise || !settings) return null;

  const unit = exercise.unitOverride ?? settings.unit;
  const history = exerciseHistory(sessions, id);
  const points = progressPoints(history);
  const best = records(history.flatMap((h) => h.sets));
  const show = (kg: number) => `${formatNumber(Math.round(fromKg(kg, unit) * 10) / 10)} ${unit}`;
  const mostReps = [...best.repsAt].sort((a, b) => Number(b[0]) - Number(a[0])).slice(0, 5);

  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">
        {exercise.name}
      </Text>
      {history.length === 0 && <Text quiet>Log a set of this exercise to see progress here.</Text>}
      {points.length > 0 && (
        <Panel>
          <ProgressChart points={points} unit={unit} />
        </Panel>
      )}
      {best.heaviestKg > 0 && (
        <Panel>
          <Text variant="heading">Records</Text>
          <Text>Heaviest weight: {show(best.heaviestKg)}</Text>
          {best.oneRepMaxKg > 0 && <Text>Best estimated one-rep max: {show(best.oneRepMaxKg)}</Text>}
          <Text>Highest set volume: {show(best.setVolumeKg)}</Text>
          {mostReps.map(([kg, reps]) => (
            <Text key={kg} variant="small" quiet>
              Most reps at {show(Number(kg))}: {reps}
            </Text>
          ))}
        </Panel>
      )}
      {[...history].reverse().map((h) => (
        <Pressable
          key={h.sessionId}
          accessibilityRole="button"
          onPress={() => router.push(`/history/${h.sessionId}`)}
          style={{ minHeight: TOUCH }}>
          <Panel>
            <Text variant="name">
              {formatDate(h.date, true)} · {h.name}
            </Text>
            <View>
              {h.sets.map((s) => (
                <Text key={s.id} variant="small">
                  {s.setType === 'warmup' ? 'Warm-up: ' : ''}
                  {s.seconds != null
                    ? formatDuration(s.seconds)
                    : s.weight != null
                      ? `${formatNumber(s.weight)} ${s.unit} × ${s.reps}`
                      : `${s.reps} reps`}
                </Text>
              ))}
            </View>
          </Panel>
        </Pressable>
      ))}
    </Screen>
  );
}
