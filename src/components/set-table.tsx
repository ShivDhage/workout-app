// The rows of sets for one exercise, used while logging and when editing history.
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { SessionExercise, SessionSet } from '@/domain/session';
import { formatDuration, summariseSets } from '@/domain/summary';
import { defaultStep, formatNumber } from '@/domain/units';
import type { Exercise, WeightUnit } from '@/domain/types';
import { showMenu } from '@/platform/menu';
import { Icon } from '@/ui/icon';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';
import { TOUCH, useTheme } from '@/ui/theme';

import { NumberValue } from './number-value';

export type SetActions = {
  patch: (setId: string, change: (set: SessionSet) => SessionSet) => void;
  toggle: (set: SessionSet) => void;
  duplicate: (set: SessionSet) => void;
  remove: (set: SessionSet) => void;
};

/** What the plan asks for, when there is no earlier set to show. */
const targetLabel = (item: SessionExercise, index: number) => {
  const planned = item.plan?.sets[index];
  const text = planned ? summariseSets({ sets: [planned], eachSide: false }).replace('1 × ', '') : '';
  return text ? `Target ${text}` : '';
};

const lastLabel = (s: SessionSet | undefined) => {
  if (!s) return '–';
  if (s.seconds != null) return formatDuration(s.seconds);
  if (s.weight != null) return `${formatNumber(s.weight)} × ${s.reps ?? '–'}`;
  return s.reps != null ? `${s.reps} reps` : '–';
};

export function SetTable({
  item,
  exercise,
  last,
  unit,
  actions,
  alwaysEditable,
}: {
  item: SessionExercise;
  exercise: Exercise;
  last?: SessionSet[];
  unit: WeightUnit;
  actions: SetActions;
  alwaysEditable?: boolean;
}) {
  const { colors } = useTheme();
  const timed = exercise.metricType === 'duration';
  const weighted = !timed && exercise.metricType !== 'reps';
  const setUnit = item.sets.find((s) => s.unit)?.unit ?? exercise.unitOverride ?? unit;
  const weightLabel = exercise.metricType === 'bodyweight_load' ? `+ ${setUnit}` : setUnit;
  const next = item.sets.find((s) => !s.completedAt)?.id;

  return (
    <View style={{ gap: 6 }}>
      {alwaysEditable && (
        <View style={styles.row}>
          <Text variant="small" quiet style={styles.number}>
            Set
          </Text>
          {weighted && (
            <Text variant="small" quiet style={styles.head}>
              {weightLabel}
            </Text>
          )}
          <Text variant="small" quiet style={styles.head}>
            {timed ? 'Time' : 'Reps'}
          </Text>
          <View style={{ width: TOUCH }} />
        </View>
      )}
      {item.sets.map((set, index) => {
        const done = set.completedAt != null;
        // While logging, only the set in focus has steppers. The others can still be tapped and typed.
        const editable = alwaysEditable;
        const change = (field: 'weight' | 'reps' | 'seconds', value: number) =>
          actions.patch(set.id, (s) => ({
            ...s,
            [field]: value,
            ...(field === 'weight' ? { unit: s.unit ?? setUnit } : {}),
          }));
        const bump = (field: 'weight' | 'reps' | 'seconds', delta: number) =>
          actions.patch(set.id, (s) => ({
            ...s,
            [field]: Math.max(0, Math.round(((s[field] ?? 0) + delta) * 100) / 100),
            ...(field === 'weight' ? { unit: s.unit ?? setUnit } : {}),
          }));
        const menu = () =>
          showMenu(`Set ${index + 1}`, [
            {
              label: set.setType === 'warmup' ? 'Mark as working set' : 'Mark as warm-up set',
              onPress: () =>
                actions.patch(set.id, (s) => ({ ...s, setType: s.setType === 'warmup' ? 'working' : 'warmup' })),
            },
            { label: 'Duplicate', onPress: () => actions.duplicate(set) },
            { label: 'Delete', destructive: true, onPress: () => actions.remove(set) },
          ]);
        if (!alwaysEditable && set.id === next) {
          return (
            <View key={set.id} style={[styles.focus, { backgroundColor: colors.control }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Press accessibilityRole="button" accessibilityLabel={`Set ${index + 1} options`} onPress={menu}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 }}>
                    <Text variant="name">
                      {set.setType === 'warmup' ? 'Warm-up set' : `Set ${index + 1} of ${item.sets.length}`}
                    </Text>
                    <Icon name="more" color={colors.quiet} size={18} />
                  </View>
                </Press>
                <Text variant="small" quiet style={{ flex: 1, textAlign: 'right' }}>
                  {last?.[index] ? `Last time ${lastLabel(last[index])}` : targetLabel(item, index)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {weighted && (
                  <View style={{ flex: 1, gap: 4 }}>
                    <NumberValue
                      big
                      label={`weight for set ${index + 1}`}
                      value={set.weight}
                      display={set.weight == null ? '–' : formatNumber(set.weight)}
                      highlight
                      onSet={(v) => change('weight', v)}
                      onStep={(d) => bump('weight', d * (exercise.weightStep ?? defaultStep(setUnit)))}
                    />
                    <Text variant="small" quiet style={{ textAlign: 'center' }}>
                      {weightLabel}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1, gap: 4 }}>
                  <NumberValue
                    big
                    label={`${timed ? 'seconds' : 'reps'} for set ${index + 1}`}
                    value={timed ? set.seconds : set.reps}
                    display={timed && set.seconds != null ? formatDuration(set.seconds) : undefined}
                    highlight
                    onSet={(v) => change(timed ? 'seconds' : 'reps', Math.round(v))}
                    onStep={(d) => bump(timed ? 'seconds' : 'reps', d * (timed ? 5 : 1))}
                  />
                  <Text variant="small" quiet style={{ textAlign: 'center' }}>
                    {timed ? 'time' : 'reps'}
                  </Text>
                </View>
              </View>
              <Press
                accessibilityRole="checkbox"
                accessibilityState={{ checked: false }}
                accessibilityLabel={`Set ${index + 1} done`}
                onPress={() => actions.toggle(set)}
                style={[styles.log, { backgroundColor: colors.accent }]}>
                <Icon name="check" color="#FFFFFF" size={20} />
                <Text variant="name" color="#FFFFFF">
                  Log set
                </Text>
              </Press>
            </View>
          );
        }
        return (
          <ReanimatedSwipeable
            key={set.id}
            friction={2}
            leftThreshold={64}
            rightThreshold={64}
            renderLeftActions={() => <SwipeLabel text="Duplicate" colour={colors.control} />}
            renderRightActions={() => <SwipeLabel text="Delete" colour={colors.accent} />}
            onSwipeableWillOpen={(direction) => (direction === 'right' ? actions.duplicate(set) : actions.remove(set))}>
            <View style={[styles.row, { backgroundColor: colors.panel }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Set ${index + 1} options`}
                onPress={menu}
                style={[styles.number, styles.tall]}>
                <Text>{set.setType === 'warmup' ? 'W' : index + 1}</Text>
              </Pressable>
              {!alwaysEditable && (
                <Text variant="small" quiet style={styles.last}>
                  {lastLabel(last?.[index])}
                </Text>
              )}
              {weighted && (
                <NumberValue
                  label={`weight for set ${index + 1}`}
                  value={set.weight}
                  display={
                    set.weight == null ? '–' : `${formatNumber(set.weight)}${alwaysEditable ? '' : ` ${setUnit}`}`
                  }
                  quiet={!alwaysEditable && !done}
                  onSet={(v) => change('weight', v)}
                  onStep={
                    editable ? (d) => bump('weight', d * (exercise.weightStep ?? defaultStep(setUnit))) : undefined
                  }
                />
              )}
              <NumberValue
                label={`${timed ? 'seconds' : 'reps'} for set ${index + 1}`}
                value={timed ? set.seconds : set.reps}
                display={
                  timed && set.seconds != null
                    ? formatDuration(set.seconds)
                    : !timed && !alwaysEditable && set.reps != null
                      ? `× ${set.reps}`
                      : undefined
                }
                quiet={!alwaysEditable && !done}
                onSet={(v) => change(timed ? 'seconds' : 'reps', Math.round(v))}
                onStep={editable ? (d) => bump(timed ? 'seconds' : 'reps', d * (timed ? 5 : 1)) : undefined}
              />
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done }}
                accessibilityLabel={`Set ${index + 1} done`}
                onPress={() => actions.toggle(set)}
                style={styles.check}>
                <Tick done={done} />
              </Pressable>
            </View>
          </ReanimatedSwipeable>
        );
      })}
    </View>
  );
}

export function Tick({ done, size = 30 }: { done: boolean; size?: number }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const scale = useSharedValue(1);
  const before = useRef(done);
  useEffect(() => {
    if (done && !before.current && !still) {
      scale.set(withSequence(withTiming(0.7, { duration: 60 }), withSpring(1, { damping: 9, stiffness: 260 })));
    }
    before.current = done;
  }, [done, still, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View
      style={[
        pop,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: done ? 0 : 2,
          borderColor: colors.quiet,
          backgroundColor: done ? colors.accent : 'transparent',
        },
      ]}>
      {done && <Icon name="check" color="#FFFFFF" size={size * 0.6} />}
    </Animated.View>
  );
}

function SwipeLabel({ text, colour }: { text: string; colour: string }) {
  return (
    <View style={{ justifyContent: 'center', paddingHorizontal: 16, backgroundColor: colour, borderRadius: 12 }}>
      <Text variant="label" color={text === 'Delete' ? '#FFFFFF' : undefined}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  focus: { borderRadius: 22, borderCurve: 'continuous', padding: 12, gap: 10 },
  log: {
    minHeight: 56,
    borderRadius: 18,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  number: { width: 26 },
  tall: { minHeight: TOUCH, justifyContent: 'center' },
  last: { width: 52 },
  head: { flex: 1, textAlign: 'center' },
  check: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
