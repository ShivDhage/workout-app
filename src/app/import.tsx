import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { saveExercise } from '@/db/exercises';
import { saveWorkout, setWorkoutDeleted } from '@/db/workouts';
import {
  buildWorkout,
  customExercise,
  matchExercise,
  nameWords,
  parseWorkouts,
  type ImportItem,
  type Match,
} from '@/domain/import';
import { searchExercises } from '@/domain/search';
import { summariseSets } from '@/domain/summary';
import type { Exercise } from '@/domain/types';
import { ensurePhotos } from '@/platform/files';
import { newId, useLibrary, useSetSetting, useWorkouts } from '@/state/data';
import { useStore } from '@/state/store';
import { Button, Field, ListGroup, ListRow, Panel, Screen, SectionTitle } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const EXAMPLE = `Workout A:
Warm up: Stairs [1][5 min]
DB chest press [4][8-10]
+ Goblet squat [4][8-10]
Chest dips [3][12,10,8]
One-arm shoulder press [4][6 each side]`;

/** Names typed the same way share one choice. */
const keyOf = (name: string) => nameWords(name).join(' ');
/** `null` means add it as a new exercise. */
type Picks = Record<string, Exercise | null>;

function Picker({
  item,
  match,
  library,
  onPick,
}: {
  item: ImportItem;
  match: Match;
  library: Exercise[];
  onPick: (exercise: Exercise | null) => void;
}) {
  const [query, setQuery] = useState('');
  const options = query.trim() ? searchExercises(library, query).slice(0, 8) : match.suggestions;
  return (
    <View style={{ gap: 8, paddingHorizontal: 14, paddingBottom: 14 }}>
      <Field label="Search the library" value={query} onChangeText={setQuery} autoCorrect={false} />
      {options.map((exercise) => (
        <Button key={exercise.id} label={exercise.name} onPress={() => onPick(exercise)} />
      ))}
      <Button kind="plain" icon="plus" label={`Add “${item.name}” as a new exercise`} onPress={() => onPick(null)} />
    </View>
  );
}

export default function ImportScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { write } = useStore();
  const library = useLibrary();
  const workouts = useWorkouts();
  const setSetting = useSetSetting();
  // A scanned code arrives as text.
  const { text: given } = useLocalSearchParams<{ text?: string }>();
  const [text, setText] = useState(given ?? '');
  const [names, setNames] = useState<Record<number, string>>({});
  const [picks, setPicks] = useState<Picks>({});
  const [openLine, setOpenLine] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const parsed = useMemo(() => parseWorkouts(text), [text]);
  const matches = useMemo(() => {
    const found = new Map<string, Match>();
    for (const item of parsed.workouts.flatMap((w) => w.items.flatMap((i) => [i, ...i.alternates]))) {
      const key = keyOf(item.name);
      if (!found.has(key)) found.set(key, matchExercise(item.name, library ?? []));
    }
    return found;
  }, [parsed, library]);
  if (!library || !workouts) return null;

  const chosen = (item: Pick<ImportItem, 'name'>): Exercise | null => {
    const key = keyOf(item.name);
    return key in picks ? picks[key] : (matches.get(key)?.exercise ?? null);
  };
  const nameOf = (index: number) =>
    names[index] ??
    parsed.workouts[index].name ??
    `Workout ${String.fromCharCode(65 + ((workouts.length + index) % 26))}`;
  const count = parsed.workouts.length;

  const save = async () => {
    setBusy(true);
    setFailed('');
    try {
      const order = Math.max(0, ...workouts.map((w) => w.sortOrder)) + 1;
      const made = new Map<string, Exercise>();
      const added: Exercise[] = [];
      const exerciseFor = (item: Pick<ImportItem, 'name' | 'sets'>) => {
        const existing = chosen(item);
        if (existing) return existing;
        const key = keyOf(item.name);
        const own = made.get(key) ?? customExercise(item, newId);
        made.set(key, own);
        return own;
      };
      const built = parsed.workouts.map((w, i) =>
        buildWorkout(
          nameOf(i).trim() || `Workout ${i + 1}`,
          w.items,
          (item) => {
            const exercise = exerciseFor(item);
            added.push(exercise);
            return exercise;
          },
          newId,
          order + i,
        ),
      );
      await write(async (db) => {
        for (const exercise of made.values()) await saveExercise(db, exercise);
        for (const workout of built) await saveWorkout(db, workout);
      });
      await setSetting('onboarded', '1');
      // Fetch photos now, so they are there without a connection later.
      for (const e of added) if (e.sourceId && !e.isCustom) ensurePhotos(e.sourceId).catch(() => {});
      toast({
        message: built.length === 1 ? `Imported ${built[0].name}` : `Imported ${built.length} workouts`,
        undo: () =>
          write(async (db) => {
            for (const workout of built) await setWorkoutDeleted(db, workout.id, true);
          }),
      });
      router.back();
    } catch (error) {
      setFailed(error instanceof Error ? error.message : 'That did not work.');
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Panel>
        <Field
          label="Paste or type your workout"
          value={text}
          onChangeText={(value) => {
            setText(value);
            setOpenLine(null);
            setNames({});
          }}
          multiline
          autoCorrect={false}
          placeholder={EXAMPLE}
          style={{ minHeight: 190, textAlignVertical: 'top' }}
        />
        <Text variant="small" quiet>
          One exercise per line: Name [sets][reps], or Name 4x8-10. Add alternates with “or”. Start a line with + (or
          label pairs A1, A2) to superset. “Warm up:” marks a warm up, and a line ending in a colon names a new workout.
        </Text>
        {text === '' && <Button label="Try the example" onPress={() => setText(EXAMPLE)} />}
      </Panel>

      {parsed.skipped.length > 0 && (
        <Text variant="small" quiet>
          Left out because they are not workouts: {parsed.skipped.join(', ')}.
        </Text>
      )}
      {parsed.errors.length > 0 && (
        <Panel>
          <Text variant="name" color={colors.danger}>
            {parsed.errors.length === 1 ? '1 line' : `${parsed.errors.length} lines`} will be skipped
          </Text>
          {parsed.errors.map((e) => (
            <View key={e.line}>
              <Text variant="small">
                Line {e.line}: {e.text}
              </Text>
              <Text variant="small" quiet>
                {e.reason}
              </Text>
            </View>
          ))}
        </Panel>
      )}

      {parsed.workouts.map((workout, index) => (
        <View key={index} style={{ gap: 8 }}>
          <SectionTitle title={nameOf(index)} />
          <Field
            label="Workout name"
            value={nameOf(index)}
            onChangeText={(value) => setNames((n) => ({ ...n, [index]: value }))}
          />
          <ListGroup>
            {workout.items.map((item) => {
              const match = matches.get(keyOf(item.name))!;
              const exercise = chosen(item);
              const picked = keyOf(item.name) in picks;
              const check = !picked && match.kind === 'close';
              const status = !exercise ? 'New exercise' : check ? `Check: ${exercise.name}` : exercise.name;
              const sets = summariseSets({
                sets: item.sets.map((s, i) => ({
                  ...s,
                  id: String(i),
                  setType: 'working',
                  weight: null,
                  weightUnit: null,
                })),
                eachSide: item.eachSide,
              });
              return (
                <View key={item.key}>
                  <ListRow
                    title={item.name}
                    detail={[
                      [item.warmup ? 'Warm up' : item.superset ? 'Superset' : '', sets, status]
                        .filter(Boolean)
                        .join(' · '),
                      item.alternates.length
                        ? `Alternates: ${item.alternates.map((a) => chosen(a)?.name ?? `${a.name} (new)`).join(', ')}`
                        : '',
                      item.note,
                    ]
                      .filter(Boolean)
                      .join('\n')}
                    leading={
                      <Icon
                        name={!exercise ? 'plus' : check ? 'info' : 'check'}
                        color={!exercise || check ? colors.groups[0][0] : colors.accentText}
                        size={20}
                      />
                    }
                    onPress={() => setOpenLine(openLine === item.key ? null : item.key)}
                  />
                  {openLine === item.key && (
                    <Picker
                      item={item}
                      match={match}
                      library={library}
                      onPick={(value) => {
                        setPicks((p) => ({ ...p, [keyOf(item.name)]: value }));
                        setOpenLine(null);
                      }}
                    />
                  )}
                </View>
              );
            })}
          </ListGroup>
        </View>
      ))}

      {failed !== '' && <Text accessibilityLiveRegion="polite">{failed}</Text>}
      {count > 0 && (
        <Button
          kind="primary"
          icon="check"
          label={count === 1 ? 'Import workout' : `Import ${count} workouts`}
          disabled={busy}
          onPress={save}
        />
      )}
    </Screen>
  );
}
