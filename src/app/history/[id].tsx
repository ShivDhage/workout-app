import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { setActions } from '@/components/set-actions';
import { SetTable } from '@/components/set-table';
import { setSessionDeleted } from '@/db/sessions';
import { formatClock, formatDate, isDateKey, localDate } from '@/domain/dates';
import { summary, type Session } from '@/domain/session';
import { formatDuration } from '@/domain/summary';
import { formatNumber, fromKg } from '@/domain/units';
import { useExercises, useSettings } from '@/state/data';
import { useSession, useSessionActions } from '@/state/session';
import { useStore } from '@/state/store';
import { Button, CommitField, Header, Panel, Screen, Stats } from '@/ui/controls';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';
import { TOUCH, useTheme } from '@/ui/theme';

const time = (iso: string) =>
  `${String(new Date(iso).getHours()).padStart(2, '0')}:${String(new Date(iso).getMinutes()).padStart(2, '0')}`;

/** Moves the start, keeping the duration unless a new one is given. */
function retime(s: Session, date: string, clock: string, minutes: number): Session {
  const start = new Date(`${date}T${clock.padStart(5, '0')}:00`);
  if (!isDateKey(date) || Number.isNaN(start.getTime()) || !(minutes >= 0)) return s;
  return {
    ...s,
    localDate: localDate(start),
    startedAt: start.toISOString(),
    endedAt: new Date(start.getTime() + minutes * 60_000).toISOString(),
  };
}

export default function HistoryEntryScreen() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const router = useRouter();
  const session = useSession(id);
  const exercises = useExercises();
  const settings = useSettings();
  const actions = useSessionActions();
  const { write } = useStore();
  const toast = useToast();
  const { colors } = useTheme();
  const [editing, setEditing] = useState(edit === '1');
  if (!session || !exercises || !settings) return null;

  const update = (change: (s: Session) => Session) => actions.update(session.id, change);
  const totals = summary(session);
  const minutes = Math.round(totals.seconds / 60);

  const remove = () => {
    write((db) => setSessionDeleted(db, session.id, true));
    toast({ message: `Deleted ${session.name}`, undo: () => write((db) => setSessionDeleted(db, session.id, false)) });
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              onPress={() => setEditing(!editing)}
              style={{ minWidth: TOUCH, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="label" color={colors.accent}>
                {editing ? 'Done' : 'Edit'}
              </Text>
            </Pressable>
          ),
        }}
      />
      <Header
        eyebrow={formatDate(session.localDate, true)}
        title={session.name}
        subtitle={`Started ${time(session.startedAt)}`}
      />
      <Stats
        items={[
          { label: 'Duration', value: formatClock(totals.seconds) },
          { label: 'Exercises', value: `${totals.exercisesDone} of ${totals.exercisesTotal}` },
          { label: 'Sets', value: String(totals.sets) },
          {
            label: 'Volume',
            value: `${Math.round(fromKg(totals.volumeKg, settings.unit)).toLocaleString()} ${settings.unit}`,
          },
        ]}
      />
      {session.note !== '' && !editing && <Text quiet>{session.note}</Text>}

      {editing && (
        <Panel>
          <CommitField
            label="Date (year-month-day)"
            value={session.localDate}
            onCommit={(d) => update((s) => retime(s, d, time(s.startedAt), minutes))}
          />
          <CommitField
            label="Start time (24 hour)"
            value={time(session.startedAt)}
            onCommit={(t) => update((s) => retime(s, s.localDate, t, minutes))}
          />
          <CommitField
            label="Minutes"
            keyboardType="number-pad"
            value={String(minutes)}
            onCommit={(m) => update((s) => retime(s, s.localDate, time(s.startedAt), Number(m)))}
          />
          <CommitField
            label="Workout note"
            value={session.note}
            multiline
            onCommit={(note) => update((s) => ({ ...s, note }))}
          />
        </Panel>
      )}

      {session.exercises.map((item) => {
        const exercise = exercises.get(item.exerciseId);
        const done = item.sets.filter((s) => s.completedAt);
        return (
          <Panel key={item.id}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Shows progress and records"
              onPress={() => router.push(`/progress/${item.exerciseId}`)}
              style={{ minHeight: TOUCH, justifyContent: 'center' }}>
              <Text variant="name">{item.name}</Text>
              <Text variant="small" quiet>
                {item.status === 'skipped'
                  ? 'Skipped'
                  : done.length === 0
                    ? 'Not completed'
                    : done.length < item.sets.length
                      ? `${done.length} of ${item.sets.length} sets`
                      : 'Completed'}
              </Text>
            </Pressable>
            {editing && exercise ? (
              <>
                <SetTable
                  item={item}
                  exercise={exercise}
                  unit={settings.unit}
                  alwaysEditable
                  actions={setActions(item.id, update, toast, null)}
                />
                <Button
                  label="Add set"
                  disabled={item.sets.length === 0}
                  onPress={() => setActions(item.id, update, toast, null).duplicate(item.sets[item.sets.length - 1])}
                />
              </>
            ) : (
              done.map((s, i) => (
                <View key={s.id} style={{ flexDirection: 'row', gap: 12 }}>
                  <Text quiet style={{ width: 24 }}>
                    {s.setType === 'warmup' ? 'W' : i + 1}
                  </Text>
                  <Text>
                    {s.seconds != null
                      ? formatDuration(s.seconds)
                      : s.weight != null
                        ? `${formatNumber(s.weight)} ${s.unit} × ${s.reps ?? '–'}`
                        : s.reps != null
                          ? `${s.reps} reps`
                          : 'Done'}
                  </Text>
                </View>
              ))
            )}
            {item.note !== '' && (
              <Text variant="small" quiet>
                {item.note}
              </Text>
            )}
          </Panel>
        );
      })}
      <Button
        icon="share"
        label="Share"
        onPress={() => router.push({ pathname: '/story', params: { sessionId: session.id } })}
      />
      {editing && <Button kind="danger" icon="trash" label="Delete this workout" onPress={remove} />}
    </Screen>
  );
}
