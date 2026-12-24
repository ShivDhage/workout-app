import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { activateAlternate, newSet, updateItem } from '@/domain/builder';
import { DEFAULT_REST_SECONDS } from '@/domain/estimate';
import { formatDuration, summariseSets } from '@/domain/summary';
import type { PlannedSet, WorkoutExercise } from '@/domain/types';
import { newId, useExercises, useSettings, useWorkoutActions, useWorkouts } from '@/state/data';
import { Button, Choice, CommitField, IconButton, Panel, Screen, Stepper } from '@/ui/controls';
import { Text } from '@/ui/text';

const number = (text: string) => {
  const value = Number(text.replace(',', '.'));
  return text.trim() === '' || !Number.isFinite(value) || value < 0 ? null : value;
};

export default function EditSetsScreen() {
  const { workoutId, item: itemId } = useLocalSearchParams<{ workoutId: string; item: string }>();
  const workouts = useWorkouts();
  const exercises = useExercises();
  const settings = useSettings();
  const actions = useWorkoutActions();
  const router = useRouter();
  const workout = workouts?.find((w) => w.id === workoutId);
  const item = workout?.groups.flatMap((g) => g.exercises).find((e) => e.id === itemId);
  const exercise = item && exercises?.get(item.exerciseId);
  if (!workout || !item || !exercise || !settings) return null;

  const unit = exercise.unitOverride ?? settings.unit;
  const timed = exercise.metricType === 'duration';
  const patch = (value: Partial<WorkoutExercise>) => actions.save(updateItem(workout, item.id, value));
  const patchSet = (id: string, value: Partial<PlannedSet>) =>
    patch({ sets: item.sets.map((s) => (s.id === id ? { ...s, ...value } : s)) });
  const rest = item.restSeconds ?? settings.restSeconds ?? DEFAULT_REST_SECONDS;

  return (
    <Screen>
      <Text variant="heading">{exercise.name}</Text>
      <Text quiet>{summariseSets(item) || 'No target set'}</Text>

      {item.sets.map((set, index) => (
        <Panel key={set.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="name">Set {index + 1}</Text>
            <IconButton
              icon="close"
              label={`Remove set ${index + 1}`}
              disabled={item.sets.length === 1}
              onPress={() =>
                actions.change(
                  workout,
                  updateItem(workout, item.id, { sets: item.sets.filter((s) => s.id !== set.id) }),
                  `Removed set ${index + 1}`,
                )
              }
            />
          </View>
          {timed ? (
            <Stepper
              label="seconds"
              value={set.seconds ?? 30}
              display={formatDuration(set.seconds ?? 30)}
              step={(set.seconds ?? 30) >= 120 ? 60 : 5}
              min={5}
              max={7200}
              onChange={(seconds) => patchSet(set.id, { seconds })}
            />
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <View style={{ gap: 4 }}>
                <Text variant="small" quiet>
                  Reps
                </Text>
                <Stepper
                  label="reps"
                  value={set.repsMin ?? 10}
                  display={set.repsMin === 0 ? 'max' : set.repsMin == null ? '–' : undefined}
                  min={1}
                  max={200}
                  onChange={(reps) =>
                    patchSet(set.id, {
                      repsMin: reps,
                      repsMax:
                        set.repsMin != null && set.repsMax == null
                          ? null
                          : Math.max(reps, set.repsMin === set.repsMax ? reps : (set.repsMax ?? reps)),
                    })
                  }
                />
              </View>
              <View style={{ gap: 4 }}>
                <Text variant="small" quiet>
                  Up to (for a range)
                </Text>
                <Stepper
                  label="top reps"
                  value={set.repsMax ?? set.repsMin ?? 10}
                  display={set.repsMax == null ? (set.repsMin ? `${set.repsMin}+` : '–') : undefined}
                  min={set.repsMin ?? 1}
                  max={200}
                  onChange={(repsMax) => patchSet(set.id, { repsMax })}
                />
              </View>
            </View>
          )}
          {!timed && exercise.metricType !== 'reps' && (
            <CommitField
              label={`Target weight (${set.weightUnit ?? unit}), optional`}
              keyboardType="decimal-pad"
              value={set.weight == null ? '' : String(set.weight)}
              onCommit={(text) => {
                const weight = number(text);
                patchSet(set.id, { weight, weightUnit: weight == null ? null : unit });
              }}
            />
          )}
        </Panel>
      ))}

      <Button
        icon="plus"
        label="Add set"
        onPress={() => {
          const { id: _, ...last } = item.sets[item.sets.length - 1] ?? newSet(newId);
          patch({ sets: [...item.sets, newSet(newId, last)] });
        }}
      />

      <Panel>
        <Text variant="label" quiet>
          Alternates, for when you can’t do this one yet
        </Text>
        {(item.alternates ?? []).map((a, i) => {
          const other = exercises?.get(a.exerciseId);
          if (!other) return null;
          return (
            <View key={a.exerciseId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Button
                grow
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
              <IconButton
                icon="close"
                label={`Remove the alternate ${other.name}`}
                onPress={() =>
                  actions.change(
                    workout,
                    updateItem(workout, item.id, { alternates: item.alternates!.filter((_, x) => x !== i) }),
                    `Removed ${other.name}`,
                  )
                }
              />
            </View>
          );
        })}
        <Button
          icon="plus"
          label="Add an alternate"
          onPress={() =>
            router.push({ pathname: '/pick-exercise', params: { workoutId: workout.id, alternateFor: item.id } })
          }
        />
        {!!item.alternates?.length && (
          <Text variant="small" quiet>
            The one in use is on the card, in logging and on the share card. Switch to it to change its sets.
          </Text>
        )}
      </Panel>

      <Panel>
        <Text variant="label" quiet>
          Rest after this exercise
        </Text>
        <Stepper
          label="rest seconds"
          value={rest}
          display={formatDuration(rest)}
          step={15}
          min={0}
          max={600}
          onChange={(restSeconds) => patch({ restSeconds })}
        />
        <Choice
          label="Sides"
          options={['both', 'each'] as const}
          names={{ both: 'Both together', each: 'Each side' }}
          value={item.eachSide ? 'each' : 'both'}
          onChange={(v) => patch({ eachSide: v === 'each' })}
        />
        <CommitField
          label="Variations, separated by commas"
          placeholder="Such as Paused, Wide grip"
          value={item.modifiers.join(', ')}
          onCommit={(text) =>
            patch({
              modifiers: text
                .split(',')
                .map((m) => m.trim())
                .filter(Boolean),
            })
          }
        />
        <CommitField
          label="Note for this workout"
          value={item.note}
          onCommit={(note) => patch({ note: note.trim() })}
          multiline
        />
      </Panel>
    </Screen>
  );
}
