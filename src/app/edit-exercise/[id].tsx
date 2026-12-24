import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CUE_LABELS } from '@/components/exercise-detail';
import { saveExercise, setExerciseDeleted, setMedia, setMediaDeleted } from '@/db/exercises';
import { EQUIPMENT, MUSCLES, PATTERNS, type Exercise, type ExerciseMedia, type Muscle } from '@/domain/types';
import { parseTime, parseYouTubeId } from '@/domain/youtube';
import { storeClip } from '@/platform/files';
import { newId, useExercises, useSettings, useMedia } from '@/state/data';
import { useStore } from '@/state/store';
import { Button, Chip, Choice, CommitField, Field, Panel, Screen, styles } from '@/ui/controls';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const EMPTY_CUES = { setup: '', move: '', breathe: '', avoid: '' };

const blank = (id: string): Exercise => ({
  id,
  name: '',
  aliases: [],
  primaryMuscles: [],
  secondaryMuscles: [],
  equipment: 'dumbbell',
  mechanic: 'compound',
  movementPattern: 'other',
  metricType: 'weight_reps',
  cues: null,
  instructions: '',
  pinnedNote: '',
  defaultRestSeconds: null,
  weightStep: null,
  unitOverride: null,
  trackRecords: true,
  isCustom: true,
  sourceId: null,
});

function Muscles({ label, value, onChange }: { label: string; value: Muscle[]; onChange: (m: Muscle[]) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" quiet>
        {label}
      </Text>
      <View style={styles.wrap}>
        {MUSCLES.map((m) => (
          <Chip
            key={m}
            label={m}
            selected={value.includes(m)}
            onPress={() => onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m])}
          />
        ))}
      </View>
    </View>
  );
}

function Media({ exerciseId }: { exerciseId: string }) {
  const { colors } = useTheme();
  const { write } = useStore();
  const media = useMedia(exerciseId);
  const toast = useToast();
  const [link, setLink] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [problem, setProblem] = useState('');

  const add = (m: Omit<ExerciseMedia, 'id'>) => write((db) => setMedia(db, exerciseId, { id: newId(), ...m }));
  const remove = (id: string, what: string) => {
    write((db) => setMediaDeleted(db, id, true));
    toast({ message: `Removed ${what}`, undo: () => write((db) => setMediaDeleted(db, id, false)) });
  };

  const pickClip = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'] });
    if (result.canceled) return;
    const source = result.assets[0].uri;
    const name = `${newId()}.${source.split('.').pop()?.toLowerCase() || 'mov'}`;
    try {
      await storeClip(source, name);
      await add({ kind: 'local_video', uri: name, startSeconds: null, endSeconds: null });
    } catch {
      setProblem('That clip could not be copied. Check the free space on your phone and try again.');
    }
  };

  const addLink = () => {
    const id = parseYouTubeId(link);
    const from = parseTime(start);
    const to = parseTime(end);
    if (!id) return setProblem('That is not a YouTube video link.');
    if ((start.trim() && from == null) || (end.trim() && to == null) || (from != null && to != null && to <= from)) {
      return setProblem('Check the start and end times. Use seconds or minutes:seconds.');
    }
    setProblem('');
    add({ kind: 'youtube', uri: id, startSeconds: from, endSeconds: to });
    setLink('');
  };

  const clip = media?.find((m) => m.kind === 'local_video');
  const video = media?.find((m) => m.kind === 'youtube');
  const photos = media?.find((m) => m.kind === 'photo_pair');
  return (
    <Panel>
      <Text variant="heading">Demo</Text>
      <Button label={clip ? 'Replace my clip' : 'Use my own clip'} onPress={pickClip} />
      {clip && <Button kind="danger" label="Remove my clip" onPress={() => remove(clip.id, 'your clip')} />}
      <Field
        label="YouTube link"
        value={link}
        onChangeText={setLink}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder={video ? `Current video: ${video.uri}` : 'Paste a link'}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Start at"
            placeholder="0:30"
            value={start}
            onChangeText={setStart}
            keyboardType="numbers-and-punctuation"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="End at"
            placeholder="1:00"
            value={end}
            onChangeText={setEnd}
            keyboardType="numbers-and-punctuation"
          />
        </View>
      </View>
      {problem !== '' && <Text color={colors.danger}>{problem}</Text>}
      <Button label="Save YouTube link" onPress={addLink} disabled={!link.trim()} />
      {video && <Button kind="danger" label="Remove YouTube link" onPress={() => remove(video.id, 'the video')} />}
      {photos && <Button kind="danger" label="Remove photos" onPress={() => remove(photos.id, 'the photos')} />}
    </Panel>
  );
}

function Form({ initial, isNew }: { initial: Exercise; isNew: boolean }) {
  const router = useRouter();
  const { write } = useStore();
  const toast = useToast();
  const [e, setE] = useState(initial);
  const set = (patch: Partial<Exercise>) => setE((current) => ({ ...current, ...patch }));
  const cues = e.cues ?? EMPTY_CUES;
  const unit = useSettings()?.unit ?? 'lb';

  const save = async () => {
    const hasCues = Object.values(cues).some((c) => c.trim());
    await write((db) => saveExercise(db, { ...e, name: e.name.trim(), cues: hasCues ? cues : null }));
    router.back();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew ? 'New exercise' : 'Edit exercise' }} />
      <Field label="Name" value={e.name} onChangeText={(name) => set({ name })} />
      <Field
        label="Pinned note"
        placeholder="Such as seat height 4"
        value={e.pinnedNote}
        onChangeText={(pinnedNote) => set({ pinnedNote })}
        multiline
      />
      <Muscles label="Main muscles" value={e.primaryMuscles} onChange={(primaryMuscles) => set({ primaryMuscles })} />
      <Muscles
        label="Also working"
        value={e.secondaryMuscles}
        onChange={(secondaryMuscles) => set({ secondaryMuscles })}
      />
      <Choice label="Equipment" options={EQUIPMENT} value={e.equipment} onChange={(v) => v && set({ equipment: v })} />
      <Choice
        label="Movement"
        options={PATTERNS}
        value={e.movementPattern}
        onChange={(v) => v && set({ movementPattern: v })}
      />
      <Choice
        label="Type"
        options={['compound', 'isolation'] as const}
        value={e.mechanic ?? undefined}
        onChange={(v) => set({ mechanic: v ?? null })}
      />
      <Choice
        label="Logged as"
        options={['weight_reps', 'bodyweight_load', 'reps', 'duration', 'distance_time'] as const}
        names={{
          weight_reps: 'Weight and reps',
          bodyweight_load: 'Body weight plus load',
          reps: 'Reps only',
          duration: 'Time',
          distance_time: 'Distance and time',
        }}
        value={e.metricType}
        onChange={(v) => v && set({ metricType: v })}
      />
      <Choice
        label="Weight unit"
        options={['default', 'lb', 'kg'] as const}
        names={{ default: 'Same as settings', lb: 'lb', kg: 'kg' }}
        value={e.unitOverride ?? 'default'}
        onChange={(v) => v && set({ unitOverride: v === 'default' ? null : v })}
      />
      <CommitField
        label="Weight step (blank for 5 lb or 2.5 kg)"
        keyboardType="decimal-pad"
        value={e.weightStep == null ? '' : String(e.weightStep)}
        onCommit={(t) => set({ weightStep: Number(t.replace(',', '.')) > 0 ? Number(t.replace(',', '.')) : null })}
      />
      <CommitField
        label="Default rest in seconds (blank for the settings value)"
        keyboardType="number-pad"
        value={e.defaultRestSeconds == null ? '' : String(e.defaultRestSeconds)}
        onCommit={(t) => set({ defaultRestSeconds: /^\d+$/.test(t.trim()) ? Number(t) : null })}
      />
      {(e.metricType === 'weight_reps' || e.metricType === 'bodyweight_load') && (
        <CommitField
          label="Training max (blank to use your best estimate)"
          keyboardType="decimal-pad"
          value={e.trainingMax == null ? '' : `${e.trainingMax}`}
          onCommit={(t) => {
            const value = Number(t.replace(',', '.'));
            set({ trainingMax: value > 0 ? value : null, trainingMaxUnit: e.unitOverride ?? unit });
          }}
        />
      )}
      <Choice
        label="Records"
        options={['on', 'off'] as const}
        names={{ on: 'Track records', off: 'Do not track' }}
        value={e.trackRecords ? 'on' : 'off'}
        onChange={(v) => v && set({ trackRecords: v === 'on' })}
      />
      {(Object.keys(CUE_LABELS) as (keyof typeof CUE_LABELS)[]).map((key) => (
        <Field
          key={key}
          label={CUE_LABELS[key]}
          value={cues[key]}
          multiline
          onChangeText={(text) => set({ cues: { ...cues, [key]: text } })}
        />
      ))}
      <Button kind="primary" label="Save" onPress={save} disabled={!e.name.trim()} />
      {isNew ? (
        <Text variant="small" quiet>
          Save first, then you can add a clip or a YouTube link.
        </Text>
      ) : (
        <Media exerciseId={e.id} />
      )}
      {!isNew && e.isCustom && (
        <Button
          kind="danger"
          label="Delete exercise"
          onPress={() => {
            write((db) => setExerciseDeleted(db, e.id, true));
            toast({ message: `Deleted ${e.name}`, undo: () => write((db) => setExerciseDeleted(db, e.id, false)) });
            router.dismissTo('/exercises');
          }}
        />
      )}
    </Screen>
  );
}

export default function EditExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercises = useExercises();
  const [freshId] = useState(newId);
  if (id === 'new') return <Form initial={blank(freshId)} isNew />;
  const exercise = exercises?.get(id);
  return exercise ? <Form initial={exercise} isNew={false} /> : null;
}
