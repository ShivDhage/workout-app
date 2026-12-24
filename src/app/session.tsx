import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseDetail } from '@/components/exercise-detail';
import { ICON_SIZE, RailRow, useGroupColours } from '@/components/group-rail';
import { RestBar } from '@/components/rest-bar';
import { setActions } from '@/components/set-actions';
import { SetTable, Tick } from '@/components/set-table';
import { sessionGroups } from '@/domain/arrange';
import { VoiceSet } from '@/components/voice-set';
import { DEFAULT_PLATES, warmupSets } from '@/domain/tools';
import { defaultStep } from '@/domain/units';
import { isTired, suggestWeight } from '@/domain/coach';
import { formatClock } from '@/domain/dates';
import { exerciseHistory } from '@/domain/progress';
import { SuggestionNote } from '@/components/suggestion';
import { useEntries } from '@/state/diary';
import {
  blankSet,
  doneSets,
  mapExercise,
  splitSides,
  toggleAll,
  type Session,
  type SessionExercise,
  type SessionSet,
} from '@/domain/session';
import type { Exercise } from '@/domain/types';
import { useScreenAwake } from '@/platform/keep-awake';
import { confirm } from '@/platform/confirm';
import { useExercises, useSettings } from '@/state/data';
import { showMenu } from '@/platform/menu';
import { voiceAvailable } from '@/platform/voice';
import { useWorkoutPulse } from '@/state/heart';
import { useActiveSession, useLastSets, useNow, useSessionActions, useSessions } from '@/state/session';
import { useToday } from '@/state/today';
import { Collapsible } from '@/ui/collapsible';
import { Button, CommitField, IconButton, Panel, Screen } from '@/ui/controls';
import { Icon, type IconName } from '@/ui/icon';
import { Press } from '@/ui/press';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';
import { TOUCH, useTheme } from '@/ui/theme';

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
  log?: Session[];
  tired: boolean;
  openId: string | null;
  onToggle: (id: string) => void;
};

function Row({ item, first, last, session, exercises, previous, log, tired, openId, onToggle }: RowProps) {
  const router = useRouter();
  const toast = useToast();
  const settings = useSettings();
  const actions = useSessionActions();
  const { colors } = useTheme();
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
  const liftUnit = exercise.unitOverride ?? settings.unit;
  const fresh = item.sets.filter((x) => !x.completedAt && x.setType !== 'warmup' && x.setType !== 'drop');
  const advice =
    open && settings.suggestions && item.plan && log && fresh.length > 0 && doneSets(item) === 0
      ? suggestWeight(
          item.plan.sets,
          exerciseHistory(log, item.exerciseId).map((h) => h.sets),
          liftUnit,
          exercise.weightStep ?? defaultStep(liftUnit),
          tired,
        )
      : null;
  const toChange =
    advice && advice.kind !== 'hold'
      ? fresh.filter((x) => x.weight !== advice.weight || x.unit !== liftUnit).map((x) => x.id)
      : [];
  const rows = setActions(item.id, update, toast, settings.restSeconds);

  const more = () => {
    const next = item.sets.find((x) => !x.completedAt && x.setType !== 'warmup') ?? item.sets[item.sets.length - 1];
    const unit = next?.unit ?? exercise.unitOverride ?? settings.unit;
    const barbell = exercise.equipment === 'barbell';
    const bar = barbell ? (settings.plates[unit] ?? DEFAULT_PLATES[unit]).bar : 0;
    showMenu(item.name, [
      ...(next?.weight
        ? [
            {
              label: 'Add warm-up sets',
              onPress: () => {
                const steps = warmupSets(next.weight!, exercise.weightStep ?? defaultStep(unit), bar);
                if (!steps.length) return toast({ message: 'That weight is light enough to start with.' });
                const before = item.sets;
                const added = steps.map((x) => ({
                  ...blankSet(randomUUID()),
                  setType: 'warmup' as const,
                  weight: x.weight,
                  reps: x.reps,
                  unit,
                }));
                update((s) => mapExercise(s, item.id, (e) => ({ ...e, sets: [...added, ...e.sets] })));
                toast({
                  message: `Added ${added.length} warm-up sets`,
                  undo: () => update((s) => mapExercise(s, item.id, (e) => ({ ...e, sets: before }))),
                });
              },
            },
          ]
        : []),
      {
        label: 'Plate calculator',
        onPress: () => router.push({ pathname: '/tools/plates', params: { weight: String(next?.weight ?? ''), unit } }),
      },
      ...(item.sets.some((x) => x.side !== 'both') || item.sets.some((x) => x.completedAt)
        ? []
        : [
            {
              label: 'Log left and right separately',
              onPress: () =>
                update((s) => mapExercise(s, item.id, (e) => ({ ...e, sets: splitSides(e.sets, randomUUID) }))),
            },
          ]),
      { label: 'Reorder or superset', onPress: () => router.push('/tools/arrange') },
      { label: 'Interval timer', onPress: () => router.push('/tools/timer') },
      {
        label: skipped ? 'Unskip' : 'Skip this exercise',
        onPress: () =>
          update((s) => ({
            ...s,
            exercises: s.exercises.map((e) =>
              e.id === item.id ? { ...e, status: skipped ? 'pending' : 'skipped' } : e,
            ),
          })),
      },
    ]);
  };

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
          <Icon name={open ? 'up' : 'down'} color={colors.quiet} size={18} />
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
      {/* Uses the full width of the card, under the rail. */}
      <View style={{ marginLeft: -(ICON_SIZE + 12) }}>
        <Collapsible open={open}>
          <View style={{ gap: 10, paddingTop: 6, backgroundColor: colors.panel }}>
            {item.plan?.tempo ? (
              <Text variant="small" quiet>
                Tempo {item.plan.tempo}: seconds down, pause, up, pause
              </Text>
            ) : null}
            {item.plan?.note ? (
              <Text variant="small" quiet>
                {item.plan.note}
              </Text>
            ) : null}
            {advice && (
              <SuggestionNote
                suggestion={advice}
                unit={liftUnit}
                onUse={
                  toChange.length
                    ? () =>
                        update((s) =>
                          mapExercise(s, item.id, (e) => ({
                            ...e,
                            sets: e.sets.map((x) =>
                              toChange.includes(x.id) ? { ...x, weight: advice.weight, unit: liftUnit } : x,
                            ),
                          })),
                        )
                    : undefined
                }
              />
            )}
            <SetTable
              item={item}
              exercise={exercise}
              last={previous?.get(item.exerciseId)}
              unit={settings.unit}
              actions={rows}
              effort={settings.effort}
              extras={(set, unit) =>
                voiceAvailable ? (
                  <VoiceSet set={set} unit={unit} onPatch={(change) => rows.patch(set.id, change)} />
                ) : null
              }
            />
            <View style={styles.buttons}>
              <Action
                icon="plus"
                label="Add set"
                onPress={() => {
                  const lastSet = item.sets[item.sets.length - 1];
                  if (lastSet) rows.duplicate(lastSet);
                }}
              />
              <Action
                icon="swap"
                label="Swap"
                onPress={() => {
                  const another = () =>
                    router.push({ pathname: '/pick-exercise', params: { sessionId: session.id, swap: item.id } });
                  const saved = (item.plan?.alternates ?? []).flatMap((a) => exercises.get(a.exerciseId) ?? []);
                  if (saved.length === 0) return another();
                  showMenu(`Swap ${item.name}`, [
                    ...saved.map((e) => ({
                      label: e.name,
                      onPress: () => actions.swapExercise(session.id, item.id, e),
                    })),
                    { label: 'Another exercise…', onPress: another },
                  ]);
                }}
              />
              <Action icon="info" label={tips ? 'Hide tips' : 'Form tips'} onPress={() => setTips(!tips)} />
              <Action icon="more" label="More" onPress={more} />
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
      </View>
    </RailRow>
  );
}

function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Press accessibilityRole="button" onPress={onPress} style={[styles.action, { backgroundColor: colors.control }]}>
      <Icon name={icon} color={colors.text} size={20} />
      <Text variant="small">{label}</Text>
    </Press>
  );
}

export default function SessionScreen() {
  useScreenAwake();
  const today = useToday();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const session = useActiveSession();
  const exercises = useExercises();
  const previous = useLastSets(session?.exercises.map((e) => e.exerciseId) ?? []);
  const log = useSessions();
  const checks = useEntries('readiness', today);
  const actions = useSessionActions();
  const now = useNow(!!session);
  const pulse = useWorkoutPulse(session?.id ?? null);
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
  const groups = sessionGroups(session);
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
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={styles.topRow}>
          <IconButton kind="filled" icon="down" label="Minimise workout" onPress={() => router.back()} />
          <View style={{ flex: 1 }}>
            <Text variant="small" quiet accessibilityRole="header" numberOfLines={1}>
              {session.name} · {done} of {session.exercises.length}
            </Text>
            <Text variant="heading" accessibilityLabel="Time elapsed">
              {formatClock((now - new Date(session.startedAt).getTime()) / 1000)}
            </Text>
          </View>
          {pulse != null && (
            <View
              accessible
              accessibilityLabel={`Heart rate ${pulse}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="heart" color={colors.accentText} size={20} />
              <Text variant="number">{pulse}</Text>
            </View>
          )}
          <Press
            accessibilityRole="button"
            onPress={finish}
            style={[styles.finish, { backgroundColor: colors.accent }]}>
            <Text variant="label" color="#FFFFFF">
              Finish
            </Text>
          </Press>
        </View>
        {/* One segment per exercise, filled as its sets are ticked. */}
        <View aria-hidden style={styles.progress}>
          {session.exercises.map((e) => (
            <View key={e.id} style={[styles.segment, { backgroundColor: colors.control }]}>
              <View
                style={{
                  height: 5,
                  width: `${e.status === 'skipped' || !e.sets.length ? 0 : (doneSets(e) / e.sets.length) * 100}%`,
                  backgroundColor: colors.accent,
                }}
              />
            </View>
          ))}
        </View>
      </View>
      <Screen contentContainerStyle={{ paddingBottom: insets.bottom + 190 }}>
        {groups.map((items) => (
          <Group
            key={items[0].id}
            items={items}
            session={session}
            exercises={exercises}
            previous={previous}
            log={log}
            tired={isTired(checks?.find((c) => c.localDate === session.localDate))}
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
          icon="share"
          label="Share today's card"
          onPress={() => router.push({ pathname: '/story', params: { sessionId: session.id } })}
        />
        <Button kind="danger" icon="trash" label="Discard workout" onPress={discard} />
      </Screen>
      <RestBar session={session} update={(change) => actions.update(session.id, change)} bottom={insets.bottom + 8} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH + 4 },
  check: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  buttons: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2 },
  top: { paddingHorizontal: 16, paddingBottom: 10, gap: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', maxWidth: 608, alignSelf: 'center' },
  finish: { minHeight: TOUCH, borderRadius: 24, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden' },
});
