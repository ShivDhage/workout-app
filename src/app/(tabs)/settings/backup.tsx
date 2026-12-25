import { useEffect, useState } from 'react';

import library from '@/data/library.json';

import { describeBackup, exportBackup, parseBackup, restoreBackup, type Backup } from '@/db/backup';
import { listEntries } from '@/db/diary';
import { seedLibrary, type Library } from '@/db/seed';
import { listSessions } from '@/db/sessions';
import type { Db } from '@/db/types';
import { mealsCsv, setsCsv } from '@/domain/csv';
import { localDate } from '@/domain/dates';
import { keepSafetyCopy, lastSafetyCopy, pickText, shareText } from '@/platform/documents';
import { useStore } from '@/state/store';
import { Button, Header, Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function BackupScreen() {
  const { write } = useStore();
  const [chosen, setChosen] = useState<Backup | null>(null);
  const [message, setMessage] = useState('');
  const [earlier, setEarlier] = useState<Backup | null>(null);
  const look = () =>
    lastSafetyCopy()
      .then((text) => setEarlier(text ? parseBackup(text) : null))
      .catch(() => setEarlier(null));
  useEffect(() => {
    look();
  }, []);
  /** Reads in the write queue, so that a save that is under way is in the file whole or not at all. */
  const settled = async <T,>(read: (db: Db) => Promise<T>): Promise<T> => {
    let found: T;
    await write(async (db) => void (found = await read(db)), true);
    return found!;
  };
  const run = (task: () => Promise<void>) => async () => {
    setMessage('');
    try {
      await task();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That did not work.');
    }
  };

  const restore = run(async () => {
    if (!chosen) return;
    await write(async (database) => {
      await keepSafetyCopy(JSON.stringify(await exportBackup(database)));
      await restoreBackup(database, chosen);
      // An older backup may miss exercises that were added since.
      await seedLibrary(database, library as Library);
    });
    setChosen(null);
    setMessage('Restored. If this is not what you wanted, tap "Undo the last restore".');
    await look();
  });

  const contents = chosen && describeBackup(chosen);
  return (
    <Screen>
      <Header title="Backup" subtitle="Keep a copy somewhere safe." />
      <Panel>
        <Text>
          A backup holds your workouts, history, schedule, food, cardio, body readings, exercises and settings. Your own
          video clips and story photos are not included, and neither are progress photos and meal photos.
        </Text>
        <Button
          kind="primary"
          icon="upload"
          label="Export backup"
          onPress={run(async () =>
            shareText(
              `workout-backup-${localDate()}.json`,
              JSON.stringify(await settled(exportBackup)),
              'application/json',
            ),
          )}
        />
        <Button
          icon="download"
          label="Export sets as CSV"
          onPress={run(async () =>
            shareText(`workout-sets-${localDate()}.csv`, setsCsv(await settled(listSessions)), 'text/csv'),
          )}
        />
        <Button
          icon="download"
          label="Export food as CSV"
          onPress={run(async () =>
            shareText(
              `workout-food-${localDate()}.csv`,
              mealsCsv(await settled((db) => listEntries(db, 'meals'))),
              'text/csv',
            ),
          )}
        />
      </Panel>
      <Panel>
        <Text variant="heading">Restore</Text>
        <Button
          label="Choose a backup file"
          onPress={run(async () => {
            const text = await pickText();
            if (text != null) setChosen(parseBackup(text));
          })}
        />
        {earlier && !chosen && (
          <Button
            label="Undo the last restore"
            onPress={() => {
              setMessage('');
              setChosen(earlier);
            }}
          />
        )}
        {contents && (
          <>
            <Text>
              Made {new Date(contents.exportedAt).toLocaleString()}. It has {contents.workouts} workouts,{' '}
              {contents.sessions} logged sessions and {contents.customExercises} exercises of your own.
            </Text>
            <Text quiet>
              Restoring replaces everything in the app. A safety copy of what you have now is saved first.
            </Text>
            <Button kind="danger" label="Replace my data with this backup" onPress={restore} />
            <Button label="Cancel" onPress={() => setChosen(null)} />
          </>
        )}
      </Panel>
      {message !== '' && <Text accessibilityLiveRegion="polite">{message}</Text>}
    </Screen>
  );
}
