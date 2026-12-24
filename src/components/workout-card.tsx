import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { activateAlternate, updateItem } from '@/domain/builder';
import { summariseSets } from '@/domain/summary';
import type { Exercise, Workout, WorkoutGroup } from '@/domain/types';
import { newId, useWorkoutActions } from '@/state/data';
import { Collapsible } from '@/ui/collapsible';
import { Button, Panel } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { TOUCH, useTheme } from '@/ui/theme';

import { ExerciseDetail } from './exercise-detail';
import { RailRow, useGroupColours } from './group-rail';

function Group({
  workout,
  group,
  exercises,
  openId,
  onToggle,
}: {
  workout: Workout;
  group: WorkoutGroup;
  exercises: Map<string, Exercise>;
  openId: string | null;
  onToggle: (id: string) => void;
}) {
  const { colors } = useTheme();
  const actions = useWorkoutActions();
  const colours = useGroupColours(group.kind, group.colourIndex);
  const soloWarmup = group.kind === 'warmup' && group.exercises.length === 1;
  return (
    <Panel style={{ gap: 0, paddingVertical: 4 }}>
      {group.exercises.map((item, index) => {
        const exercise = exercises.get(item.exerciseId);
        const open = openId === item.id;
        const name = exercise?.name ?? 'Missing exercise';
        const title = soloWarmup ? 'Warm up' : [name, ...item.modifiers].join(', ');
        const detail = soloWarmup ? [name, summariseSets(item)].filter(Boolean).join(', ') : summariseSets(item);
        return (
          <RailRow key={item.id} {...colours} first={index === 0} last={index === group.exercises.length - 1}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${title}, ${detail}`}
              onPress={() => onToggle(item.id)}
              style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text variant="name">{title}</Text>
                <Text variant="small" quiet>
                  {detail}
                </Text>
              </View>
              <Icon name={open ? 'up' : 'down'} color={colors.quiet} size={18} />
            </Pressable>
            <Collapsible open={open}>
              {exercise && (
                <View style={{ gap: 12, paddingTop: 10 }}>
                  {item.note !== '' && <Text quiet>{item.note}</Text>}
                  {!!item.alternates?.length && (
                    <View style={{ gap: 8 }}>
                      <Text variant="label" quiet>
                        Can’t do this one yet?
                      </Text>
                      {item.alternates.map((a, i) => {
                        const other = exercises.get(a.exerciseId);
                        return other ? (
                          <Button
                            key={a.exerciseId}
                            icon="swap"
                            label={`Use ${other.name}`}
                            onPress={() =>
                              actions.change(
                                workout,
                                updateItem(workout, item.id, activateAlternate(item, i, newId)),
                                `Switched to ${other.name}`,
                              )
                            }
                          />
                        ) : null;
                      })}
                    </View>
                  )}
                  <ExerciseDetail exercise={exercise} />
                </View>
              )}
            </Collapsible>
          </RailRow>
        );
      })}
    </Panel>
  );
}

/** The group rail for a whole workout. One row is open at a time. */
export function WorkoutRail({ workout, exercises }: { workout: Workout; exercises: Map<string, Exercise> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <View style={{ gap: 10 }}>
      {workout.groups.map((group) => (
        <Group
          key={group.id}
          workout={workout}
          group={group}
          exercises={exercises}
          openId={openId}
          onToggle={(id) => setOpenId((current) => (current === id ? null : id))}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH + 4 },
});
