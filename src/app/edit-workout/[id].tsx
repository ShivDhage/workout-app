import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { useGroupColours, RailRow } from '@/components/group-rail';
import { canGroupWithNext, groupWithNext, moveGroup, moveItem, removeExercise, ungroup } from '@/domain/builder';
import { summariseSets } from '@/domain/summary';
import type { Exercise, Workout, WorkoutExercise, WorkoutGroup } from '@/domain/types';
import { showMenu, type MenuItem } from '@/platform/menu';
import { newId, useExercises, useWorkoutActions, useWorkouts } from '@/state/data';
import { Button, CommitField, IconButton, Panel, Screen } from '@/ui/controls';
import { DragList } from '@/ui/drag-list';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { TOUCH, useTheme } from '@/ui/theme';

function GroupRows({
  group,
  exercises,
  onOpen,
  onMenu,
  onRemove,
}: {
  group: WorkoutGroup;
  exercises: Map<string, Exercise>;
  onOpen: (item: WorkoutExercise) => void;
  onMenu: (item: WorkoutExercise) => void;
  onRemove: (item: WorkoutExercise) => void;
}) {
  const { colors } = useTheme();
  const colours = useGroupColours(group.kind, group.colourIndex);
  return group.exercises.map((item, index) => {
    const name = exercises.get(item.exerciseId)?.name ?? 'Missing exercise';
    return (
      <ReanimatedSwipeable
        key={item.id}
        friction={2}
        renderRightActions={() => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onRemove(item)}
            style={{
              backgroundColor: colors.accent,
              justifyContent: 'center',
              paddingHorizontal: 16,
              borderRadius: 12,
            }}>
            <Text variant="label" color="#FFFFFF">
              Remove
            </Text>
          </Pressable>
        )}>
        <View style={{ backgroundColor: colors.panel }}>
          <RailRow {...colours} first={index === 0} last={index === group.exercises.length - 1}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Edit sets and reps"
                onPress={() => onOpen(item)}
                style={{ flex: 1, minHeight: TOUCH, justifyContent: 'center' }}>
                <Text variant="name">{name}</Text>
                <Text variant="small" quiet>
                  {summariseSets(item)}
                </Text>
              </Pressable>
              <IconButton icon="more" label={`Options for ${name}`} onPress={() => onMenu(item)} />
            </View>
          </RailRow>
        </View>
      </ReanimatedSwipeable>
    );
  });
}

export default function EditWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const actions = useWorkoutActions();
  const { colors } = useTheme();
  const workout = workouts?.find((w) => w.id === id);
  if (!workout || !exercises) return null;

  const change = (next: Workout, message: string) => actions.change(workout, next, message);
  const openSets = (item: WorkoutExercise) =>
    router.push({ pathname: '/edit-sets/[workoutId]', params: { workoutId: workout.id, item: item.id } });
  const remove = (item: WorkoutExercise) =>
    change(removeExercise(workout, item.id), `Removed ${exercises.get(item.exerciseId)?.name ?? 'exercise'}`);

  const itemMenu = (group: WorkoutGroup, item: WorkoutExercise) => {
    const items: MenuItem[] = [
      { label: 'Edit sets and reps', onPress: () => openSets(item) },
      {
        label: 'Add an alternate',
        onPress: () =>
          router.push({ pathname: '/pick-exercise', params: { workoutId: workout.id, alternateFor: item.id } }),
      },
      { label: 'Move up', onPress: () => change(moveItem(workout, item.id, -1), 'Moved up') },
      { label: 'Move down', onPress: () => change(moveItem(workout, item.id, 1), 'Moved down') },
    ];
    if (canGroupWithNext(workout, group.id)) {
      items.push({
        label: 'Superset with the next',
        onPress: () => change(groupWithNext(workout, group.id), 'Made a superset'),
      });
    }
    if (group.kind !== 'warmup' && group.exercises.length > 1) {
      items.push({
        label: 'Split the superset',
        onPress: () => change(ungroup(workout, group.id, newId), 'Split the superset'),
      });
    }
    items.push({ label: 'Remove', destructive: true, onPress: () => remove(item) });
    showMenu(exercises.get(item.exerciseId)?.name ?? 'Exercise', items);
  };

  const add = (warmup: boolean) =>
    router.push({ pathname: '/pick-exercise', params: { workoutId: workout.id, warmup: warmup ? '1' : '0' } });

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={{ minWidth: TOUCH, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="label" color={colors.accentText}>
                Done
              </Text>
            </Pressable>
          ),
        }}
      />
      <CommitField
        label="Name"
        value={workout.name}
        onCommit={(name) => name.trim() && actions.save({ ...workout, name: name.trim() })}
      />
      <CommitField
        label="Focus"
        placeholder="Such as Full body"
        value={workout.focus}
        onCommit={(focus) => actions.save({ ...workout, focus: focus.trim() })}
      />
      {workout.groups.length === 0 && <Text quiet>Add your first exercise.</Text>}
      <DragList
        items={workout.groups.map((group) => ({ key: group.id, draggable: group.kind !== 'warmup', group }))}
        onMove={(groupId, to) => change(moveGroup(workout, groupId, to), 'Moved')}
        render={({ group }, handle) => (
          <Panel style={{ gap: 0, paddingVertical: 4 }}>
            {handle?.(
              <View
                accessible
                accessibilityLabel="Hold and drag to reorder. You can also use Move up and Move down in the options."
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 32 }}>
                <Icon name="grip" color={colors.quiet} size={18} />
                <Text variant="small" quiet>
                  {group.exercises.length > 1 ? 'Superset' : 'Hold to drag'}
                </Text>
              </View>,
            )}
            <GroupRows
              group={group}
              exercises={exercises}
              onOpen={openSets}
              onRemove={remove}
              onMenu={(item) => itemMenu(group, item)}
            />
          </Panel>
        )}
      />
      <Button kind="primary" icon="plus" label="Add exercise" onPress={() => add(false)} />
      <Button icon="flame" label="Add warm up" onPress={() => add(true)} />
    </Screen>
  );
}
