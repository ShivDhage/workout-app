import { useLocalSearchParams, useRouter } from 'expo-router';

import { ProgressChart } from '@/components/progress-chart';
import { formatDate } from '@/domain/dates';
import { exerciseHistory, progressPoints } from '@/domain/progress';
import { records } from '@/domain/records';
import { formatDuration } from '@/domain/summary';
import { formatNumber, fromKg } from '@/domain/units';
import { useExercises, useSettings } from '@/state/data';
import { useSessions } from '@/state/session';
import { Empty, Header, ListGroup, ListRow, Panel, Screen, SectionTitle, Stats } from '@/ui/controls';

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
      <Header eyebrow="Progress" title={exercise.name} />
      {history.length === 0 && (
        <Empty icon="chart" title="No sets yet" text="Log a set of this exercise to see progress here." />
      )}
      {points.length > 0 && (
        <Panel>
          <ProgressChart points={points} unit={unit} />
        </Panel>
      )}
      {best.heaviestKg > 0 && (
        <>
          <SectionTitle title="Records" />
          <Stats
            items={[
              { label: 'Heaviest weight', value: show(best.heaviestKg) },
              ...(best.oneRepMaxKg > 0 ? [{ label: 'Est. one-rep max', value: show(best.oneRepMaxKg) }] : []),
              { label: 'Best set volume', value: show(best.setVolumeKg) },
            ]}
          />
          {mostReps.length > 0 && (
            <ListGroup>
              {mostReps.map(([kg, reps]) => (
                <ListRow key={kg} title={`Most reps at ${show(Number(kg))}`} value={String(reps)} />
              ))}
            </ListGroup>
          )}
        </>
      )}
      {history.length > 0 && <SectionTitle title="Past sets" />}
      {history.length > 0 && (
        <ListGroup>
          {[...history].reverse().map((h) => (
            <ListRow
              key={h.sessionId}
              title={`${formatDate(h.date, true)} · ${h.name}`}
              detail={h.sets
                .map((s) => {
                  const text =
                    s.seconds != null
                      ? formatDuration(s.seconds)
                      : s.weight != null
                        ? `${formatNumber(s.weight)} ${s.unit} × ${s.reps ?? '–'}`
                        : s.reps != null
                          ? `${s.reps} reps`
                          : 'Done';
                  return s.setType === 'warmup' ? `Warm-up ${text}` : text;
                })
                .join(',  ')}
              onPress={() => router.push(`/history/${h.sessionId}`)}
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
