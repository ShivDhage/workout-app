import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MonthCalendar } from '@/components/month-calendar';
import { monthName, type DateKey } from '@/domain/dates';
import { summary, type Session } from '@/domain/session';
import type { Settings } from '@/state/data';
import { useToday } from '@/state/today';
import { Empty, ListGroup, ListRow } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export function SessionLog({ sessions, settings }: { sessions: Session[]; settings: Settings }) {
  const today = useToday();
  const router = useRouter();
  const { colors } = useTheme();
  const [selected, setSelected] = useState<DateKey | null>(null);
  const shown = selected ? sessions.filter((s) => s.localDate === selected) : sessions.slice(0, 50);

  const trained = new Set(sessions.map((s) => s.localDate));

  return (
    <>
      <MonthCalendar
        today={today}
        trained={trained}
        weekStartsOn={settings.weekStartsOn}
        selected={selected}
        onSelect={setSelected}
      />
      {shown.length === 0 && (
        <Empty
          icon="chart"
          title={selected ? 'Nothing logged' : 'No history yet'}
          text={selected ? 'No workout on this day.' : 'Finish a workout and it shows up here.'}
        />
      )}
      {shown.length > 0 && (
        <ListGroup>
          {shown.map((s) => {
            const totals = summary(s);
            return (
              <ListRow
                key={s.id}
                leading={
                  <View style={[styles.date, { backgroundColor: colors.accentSoft }]}>
                    <Text variant="number">{Number(s.localDate.slice(8))}</Text>
                    <Text variant="small" quiet>
                      {monthName(Number(s.localDate.slice(5, 7))).slice(0, 3)}
                    </Text>
                  </View>
                }
                title={s.name}
                detail={`${totals.exercisesDone} of ${totals.exercisesTotal} exercises · ${totals.sets} sets${totals.skipped ? ` · ${totals.skipped} skipped` : ''}`}
                onPress={() => router.push(`/history/${s.id}`)}
              />
            );
          })}
        </ListGroup>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  date: { width: 46, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
