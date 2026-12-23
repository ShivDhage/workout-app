import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MonthCalendar } from '@/components/month-calendar';
import { formatDate, localDate, type DateKey } from '@/domain/dates';
import { summary } from '@/domain/session';
import { useSettings } from '@/state/data';
import { useSessions } from '@/state/session';
import { Button, Screen, styles } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const sessions = useSessions();
  const settings = useSettings();
  const [selected, setSelected] = useState<DateKey | null>(null);
  if (!sessions || !settings) return null;
  const shown = selected ? sessions.filter((s) => s.localDate === selected) : sessions.slice(0, 50);

  return (
    <Screen contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 90 }}>
      <Text variant="title" accessibilityRole="header">
        History
      </Text>
      <MonthCalendar
        today={localDate()}
        trained={new Set(sessions.map((s) => s.localDate))}
        weekStartsOn={settings.weekStartsOn}
        selected={selected}
        onSelect={setSelected}
      />
      {shown.length === 0 && (
        <Text quiet>{selected ? 'Nothing logged on this day.' : 'Finish a workout and it shows up here.'}</Text>
      )}
      {shown.map((s) => {
        const totals = summary(s);
        return (
          <Pressable
            key={s.id}
            accessibilityRole="button"
            onPress={() => router.push(`/history/${s.id}`)}
            style={[styles.panel, { backgroundColor: colors.panel, gap: 2 }]}>
            <Text variant="heading">{s.name}</Text>
            <Text variant="small" quiet>
              {formatDate(s.localDate, true)}
            </Text>
            <Text variant="small">
              {totals.exercisesDone} of {totals.exercisesTotal} exercises · {totals.sets} sets
              {totals.skipped ? ` · ${totals.skipped} skipped` : ''}
            </Text>
          </Pressable>
        );
      })}
      <Button icon="plus" label="Add a past workout" onPress={() => router.push('/add-past')} />
    </Screen>
  );
}
