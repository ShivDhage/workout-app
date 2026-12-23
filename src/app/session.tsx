import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseDetail } from '@/components/exercise-detail';
import { RailRow, useGroupColours } from '@/components/group-rail';
import { RestBar } from '@/components/rest-bar';
import { setActions } from '@/components/set-actions';
import { SetTable, Tick } from '@/components/set-table';
import { formatClock } from '@/domain/dates';
import {
  doneSets,
  mapExercise,
  toggleAll,
  type Session,
  type SessionExercise,
  type SessionSet,
} from '@/domain/session';
import type { Exercise } from '@/domain/types';
import { useScreenAwake } from '@/platform/keep-awake';
import { confirm } from '@/platform/confirm';
import { useExercises, useSettings } from '@/state/data';
import { useActiveSession, useLastSets, useNow, useSessionActions } from '@/state/session';
import { Collapsible } from '@/ui/collapsible';
import { Button, CommitField, Panel, Screen } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';
import { TOUCH } from '@/ui/theme';

function Group({ items, ...rest }: { items: SessionExercise[] } & Omit<RowProps, 'item' | 'first' | 'last'>) {
  return (
    <Panel style={{ gap: 0, paddingVertical: 4 }}>
      {items.map((item, i) => (
        <Row key={item.id} item={item} first={i === 0} last={i === items.length - 1} {...rest} />
      ))}
    </Panel>
  );
}

type RowProps = {
  item: SessionExercise;
  first: boolean;
  last: boolean;
  session: Session;
  exercises: Map<string, Exercise>;
  previous?: Map<string, SessionSet[]>;
  openId: string | null;
  onToggle: (id: string) => void;
};

function Row({ item, first, last, session, exercises, previous, openId, onToggle }: RowProps) {
  const router = useRouter();
  const toast = useToast();
  const settings = useSettings();
  const actions = useSessionActions();
  const colours = useGroupColours(item.group.kind, item.group.colourIndex);
  const [tips, setTips] = useState(false);
  const exercise = exercises.get(item.exerciseId);
  if (!exercise || !settings) return null;

  const update = (change: (s: Session) => Session) => actions.update(session.id, change);
  const open = openId === item.id;
  const skipped = item.status === 'skipped';
  const complete = item.sets.length > 0 && doneSets(item) === item.sets.length;
  const rest = item.plan?.restSeconds ?? settings.restSeconds;
  const detail = skipped
    ? 'Skipped'
    : `${doneSets(item)} of ${item.sets.length} sets${item.group.kind === 'warmup' ? '' : ` · rest ${rest} s`}${item.plan?.eachSide ? ' · each side' : ''}`;
  const rows = setActions(item.id, update, toast, settings.restSeconds);

  return (
    <RailRow {...colours} first={first} last={last}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => onToggle(item.id)}
          style={styles.name}>
          <View style={{ flex: 1 }}>
            <Text variant="name">{item.name}</Text>
            <Text variant="small" quiet>
              {session.currentId === item.id && !complete && !skipped ? `Up next · ${detail}` : detail}
            </Text>
          </View>
          <Icon name={open ? 'up' : 'down'} color="#8E8B9A" />
        </Pressable>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: complete }}
          accessibilityLabel={`All sets of ${item.name} done`}
          onPress={() => update((s) => toggleAll(s, item.id))}
          style={styles.check}>
          <Tick done={complete} size={34} />
        </Pressable>
      </View>
      <Collapsible open={open}>
        <View style={{ gap: 10, paddingTop: 6 }}>
          <SetTable
            item={item}
            exercise={exercise}
            last={previous?.get(item.exerciseId)}
            unit={settings.unit}
            actions={rows}
          />
          <View style={styles.buttons}>
            <Button
              label="Add set"
              onPress={() => {
                const lastSet = item.sets[item.sets.length - 1];
                if (lastSet) rows.duplicate(lastSet);
              }}
            />
            <Button
              label="Swap"
              onPress={() =>
                router.push({ pathname: '/pick-exercise', params: { sessionId: session.id, swap: item.id } })
              }
            />
            <Button
              label={skipped ? 'Unskip' : 'Skip'}
              onPress={() =>
                update((s) => ({
                  ...s,
                  exercises: s.exercises.map((e) =>
                    e.id === item.id ? { ...e, status: skipped ? 'pending' : 'skipped' } : e,
                  ),
                }))
              }
            />
            <Button label={tips ? 'Hide tips' : 'Form tips'} onPress={() => setTips(!tips)} />
          </View>
          {tips && <ExerciseDetail exercise={exercise} />}
          <CommitField
            label="Note for today"
            value={item.note}
            multiline
            onCommit={(note) => update((s) => mapExercise(s, item.id, (e) => ({ ...e, note: note.trim() })))}
          />
        </View>
      </Collapsible>
    </RailRow>
  );
}

export default function SessionScreen() {
  useScreenAwake();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useActiveSession();
  const exercises = useExercises();
  const previous = useLastSets(session?.exercises.map((e) => e.exerciseId) ?? []);
  const actions = useSessionActions();
  const now = useNow(!!session);
  const [chosen, setChosen] = useState<{ id: string | null } | null>(null);
  const [followed, setFollowed] = useState<string | null>(null);

  // When the highlight moves on, the open row follows it.
  if (session && session.currentId !== followed) {
    setFollowed(session.currentId);
    setChosen(null);
  }
  if (session === undefined || !exercises) return null;
  if (session === null) {
    return (
      <Screen>
        <Text quiet>No workout is running.</Text>
        <Button label="Close" onPress={() => router.back()} />
      </Screen>
    );
  }

  const openId = chosen ? chosen.id : session.currentId;
  const groups: SessionExercise[][] = [];
  for (const e of session.exercises) {
    const group = groups[groups.length - 1];
    if (group && group[0].group.key === e.group.key) group.push(e);
    else groups.push([e]);
  }
  const done = session.exercises.filter((e) => e.status === 'done').length;
  const ticked = session.exercises.reduce((n, e) => n + doneSets(e), 0);

  const discard = () =>
    confirm('Discard this workout?', 'The sets you logged will not be saved to history.', 'Discard', async () => {
      await actions.discard(session.id);
      router.back();
    });
  const finish = async () => {
    if (ticked === 0) return discard();
    await actions.finish(session.id);
    router.replace(`/summary/${session.id}`);
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 130 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Minimise workout"
            onPress={() => router.back()}
            style={styles.check}>
            <Icon name="down" color="#8E8B9A" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text variant="title" accessibilityRole="header">
              {session.name}
            </Text>
            <Text quiet>
              {formatClock((now - new Date(session.startedAt).getTime()) / 1000)} elapsed · {done} of{' '}
              {session.exercises.length} done
            </Text>
          </View>
          <Button kind="primary" label="Finish" onPress={finish} />
        </View>
        {groups.map((items) => (
          <Group
            key={items[0].id}
            items={items}
            session={session}
            exercises={exercises}
            previous={previous}
            openId={openId}
            onToggle={(id) => setChosen({ id: openId === id ? null : id })}
          />
        ))}
        <Button
          icon="plus"
          label="Add exercise"
          onPress={() => router.push({ pathname: '/pick-exercise', params: { sessionId: session.id } })}
        />
        <CommitField
          label="Workout note"
          value={session.note}
          multiline
          onCommit={(note) => actions.update(session.id, (s) => ({ ...s, note: note.trim() }))}
        />
        <Button
          label="Share today's card"
          onPress={() => router.push({ pathname: '/story', params: { sessionId: session.id } })}
        />
        <Button kind="danger" label="Discard workout" onPress={discard} />
      </Screen>
      <RestBar session={session} update={(change) => actions.update(session.id, change)} bottom={insets.bottom + 8} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH },
  check: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
