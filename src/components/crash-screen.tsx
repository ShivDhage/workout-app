// Shown instead of the app when it cannot start or a screen breaks. It uses no settings, fonts or store, since any of
// those may be what failed.
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { exportBackup } from '@/db/backup';
import { NewerDatabaseError } from '@/db/migrations';
import { localDate } from '@/domain/dates';
import { shareText } from '@/platform/documents';
import { openDatabase } from '@/state/store';
import { PALETTES } from '@/ui/theme';

const colors = PALETTES.dark;

export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const [message, setMessage] = useState('');
  useEffect(() => {
    SplashScreen.hide();
    console.warn('The app stopped', error);
  }, [error]);

  const share = async () => {
    setMessage('');
    let backup: string;
    try {
      backup = JSON.stringify(await exportBackup(await openDatabase()));
    } catch {
      setMessage('Your data could not be read. Close the app fully, open it and try again.');
      return;
    }
    try {
      await shareText(`workout-backup-${localDate()}.json`, backup, 'application/json');
    } catch {
      setMessage('The backup could not be saved. Free some space on the phone and try again.');
    }
  };
  const newer = error instanceof NewerDatabaseError;
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        {newer ? 'Update the app to open your data' : 'Something went wrong'}
      </Text>
      <Text style={styles.text}>
        {newer
          ? 'A newer version of the app has used this data. Install that version again. Nothing has been changed.'
          : 'Try again. If this keeps happening, save a backup, then close the app fully and open it again.'}
      </Text>
      <Text style={styles.text}>Do not delete the app: that would erase your data.</Text>
      {!newer && <Action label="Try again" onPress={() => void retry()} />}
      <Action label="Save a backup" onPress={() => void share()} />
      {message !== '' && <Text style={styles.text}>{message}</Text>}
      <Text selectable style={styles.detail}>
        {error.message}
      </Text>
    </ScrollView>
  );
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 },
  title: { color: colors.text, fontSize: 26, fontWeight: '700' },
  text: { color: colors.text, fontSize: 17, lineHeight: 24 },
  detail: { color: colors.quiet, fontSize: 14 },
  button: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
});
