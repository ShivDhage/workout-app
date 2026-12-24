// The rows of sets for one exercise, used while logging and when editing history.
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import type { SessionExercise, SessionSet } from '@/domain/session';
import { formatDuration } from '@/domain/summary';
import { defaultStep, formatNumber } from '@/domain/units';
import type { Exercise, WeightUnit } from '@/domain/types';
import { showMenu } from '@/platform/menu';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { TOUCH, useTheme } from '@/ui/theme';

import { NumberValue } from './number-value';

export type SetActions = {
  patch: (setId: string, change: (set: SessionSet) => SessionSet) => void;
  toggle: (set: SessionSet) => void;
  duplicate: (set: SessionSet) => void;
  remove: (set: SessionSet) => void;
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
      <View style={styles.row}>
        <Text variant="small" quiet style={styles.number}>
          Set
        </Text>
        {!alwaysEditable && (
          <Text variant="small" quiet style={styles.last}>
            Last
          </Text>
        )}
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
      {item.sets.map((set, index) => {
        const done = set.completedAt != null;
        const editable = alwaysEditable || !done;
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
                  display={set.weight == null ? '–' : formatNumber(set.weight)}
                  highlight={set.id === next}
                  onSet={(v) => change('weight', v)}
                  onStep={
                    editable ? (d) => bump('weight', d * (exercise.weightStep ?? defaultStep(setUnit))) : undefined
                  }
                />
              )}
              <NumberValue
                label={`${timed ? 'seconds' : 'reps'} for set ${index + 1}`}
                value={timed ? set.seconds : set.reps}
                display={timed && set.seconds != null ? formatDuration(set.seconds) : undefined}
                highlight={set.id === next}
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
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: done ? 0 : 2,
        borderColor: colors.quiet,
        backgroundColor: done ? colors.accent : 'transparent',
      }}>
      {done && <Icon name="check" color="#FFFFFF" size={size * 0.6} />}
    </View>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  number: { width: 26 },
  tall: { minHeight: TOUCH, justifyContent: 'center' },
  last: { width: 52 },
  head: { flex: 1, textAlign: 'center' },
  check: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
