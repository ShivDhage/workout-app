import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { saveExercise } from '@/db/exercises';
import { saveSession, setSessionDeleted } from '@/db/sessions';
import { formatDate, localDate } from '@/domain/dates';
import { isDuplicate, parseHistory, toSession } from '@/domain/history-import';
import { customExercise, matchExercise, nameWords, type ImportSet } from '@/domain/import';
import type { Exercise, WeightUnit } from '@/domain/types';
import { pickText } from '@/platform/documents';
import { newId, useLibrary, useSettings } from '@/state/data';
import { useSessions } from '@/state/session';
import { useStore } from '@/state/store';
import { Button, Empty, ListGroup, ListRow, Panel, Screen, SectionTitle, Segmented, Stats } from '@/ui/controls';
import { useToast } from '@/ui/overlays';
import { Text } from '@/ui/text';

const keyOf = (name: string) => nameWords(name).join(' ') || name.toLowerCase();

export default function ImportHistoryScreen() {
  const router = useRouter();
  const toast = useToast();
  const { write } = useStore();
  const library = useLibrary();
  const settings = useSettings();
  const existing = useSessions();
  const [text, setText] = useState<string | null>(null);
  const [chosenUnit, setUnit] = useState<WeightUnit | null>(null);
  const [own, setOwn] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const unit = chosenUnit ?? settings?.unit ?? 'lb';

  const read = useMemo(() => {
    if (text == null) return null;
    try {
      return { file: parseHistory(text, unit), error: '' };
    } catch (error) {
      return { file: null, error: error instanceof Error ? error.message : 'This file could not be read.' };
    }
  }, [text, unit]);
  const names = useMemo(() => {
    const found = new Map<string, { name: string; sets: number; match: Exercise | null; exact: boolean }>();
    for (const e of read?.file?.sessions.flatMap((s) => s.exercises) ?? []) {
      const key = keyOf(e.name);
      const entry = found.get(key);
      if (entry) entry.sets += e.sets.length;
      else {
        const match = matchExercise(e.name, library ?? []);
        found.set(key, { name: e.name, sets: e.sets.length, match: match.exercise, exact: match.kind === 'exact' });
      }
    }
    return found;
  }, [read, library]);
  if (!library || !settings || !existing) return null;

  const file = read?.file;
  const fresh = file?.sessions.filter((s) => !isDuplicate(s, existing)) ?? [];
  const again = (file?.sessions.length ?? 0) - fresh.length;
  const days = fresh.map((s) => localDate(s.startedAt)).sort();

  const choose = async () => {
    setFailed('');
    try {
      const picked = await pickText();
      if (picked != null) setText(picked);
    } catch {
      setFailed('That file could not be opened.');
    }
  };

  const save = async () => {
    setBusy(true);
    setFailed('');
    try {
      const made = new Map<string, Exercise>();
      // What was logged says whether a new exercise is timed or lifted.
      const logged = new Map<string, ImportSet[]>();
      for (const e of fresh.flatMap((s) => s.exercises)) {
        const sets = e.sets.map((s) => ({
          repsMin: s.reps ?? (s.weight ? 1 : null),
          repsMax: s.reps,
          seconds: s.seconds,
        }));
        logged.set(keyOf(e.name), [...(logged.get(keyOf(e.name)) ?? []), ...sets]);
      }
      const exerciseFor = (name: string) => {
        const key = keyOf(name);
        const known = names.get(key);
        if (known?.match && !own.has(key)) return known.match;
        const mine = made.get(key) ?? customExercise({ name, sets: logged.get(key) ?? [] }, newId);
        made.set(key, mine);
        return mine;
      };
      const built = fresh.map((s) => toSession(s, exerciseFor, newId));
      await write(async (db) => {
        for (const e of made.values()) await saveExercise(db, e);
        for (const s of built) await saveSession(db, s);
      });
      toast({
        message: `Imported ${built.length} ${built.length === 1 ? 'workout' : 'workouts'}`,
        undo: () =>
          write(async (db) => {
            for (const s of built) await setSessionDeleted(db, s.id, true);
          }),
      });
      router.back();
    } catch {
      setFailed('The import did not finish. Try again: workouts that were already added are skipped.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      {!file ? (
        <Empty
          icon="download"
          title="Bring your history"
          text="Choose the CSV file you exported from Strong, Hevy or Jefit. You see what is in it before anything is saved.">
          <Button kind="primary" label="Choose a file" onPress={choose} />
        </Empty>
      ) : (
        <>
          <Stats
            items={[
              { label: 'New workouts', value: String(fresh.length) },
              { label: 'Already here', value: String(again) },
            ]}
          />
          <Text quiet>
            From {file.format}
            {days.length > 0 && `, ${formatDate(days[0], true)} to ${formatDate(days.at(-1)!, true)}`}.
            {file.skipped > 0 && ` ${file.skipped} lines could not be read and are left out.`}
          </Text>
          {!file.unitKnown && (
            <Panel>
              <Segmented
                label="This file does not say which unit its weights are in"
                options={['lb', 'kg'] as const}
                names={{ lb: 'lb', kg: 'kg' }}
                value={unit}
                onChange={setUnit}
              />
            </Panel>
          )}
          <SectionTitle title="Exercises" note="Tap a match that is wrong to add it as a new exercise instead." />
          <ListGroup>
            {[...names]
              .sort((a, b) => Number(!!a[1].match) - Number(!!b[1].match) || Number(a[1].exact) - Number(b[1].exact))
              .map(([key, n]) => {
                const used = n.match && !own.has(key);
                return (
                  <ListRow
                    key={key}
                    title={n.name}
                    detail={used ? `${n.exact ? '' : 'Check: '}saved as ${n.match!.name}` : 'New exercise of your own'}
                    value={n.sets === 1 ? '1 set' : `${n.sets} sets`}
                    onPress={
                      n.match
                        ? () => {
                            const next = new Set(own);
                            if (!next.delete(key)) next.add(key);
                            setOwn(next);
                          }
                        : undefined
                    }
                  />
                );
              })}
          </ListGroup>
          <Button
            kind="primary"
            label={busy ? 'Importing…' : `Import ${fresh.length} ${fresh.length === 1 ? 'workout' : 'workouts'}`}
            disabled={busy || fresh.length === 0}
            onPress={save}
          />
          <Button label="Choose another file" disabled={busy} onPress={choose} />
        </>
      )}
      {!!(failed || read?.error) && <Text accessibilityLiveRegion="polite">{failed || read?.error}</Text>}
    </Screen>
  );
}
