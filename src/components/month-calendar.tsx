import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDate, monthGrid, monthName, WEEKDAYS, type DateKey } from '@/domain/dates';
import { IconButton, Panel } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export function MonthCalendar({
  today,
  trained,
  weekStartsOn,
  selected,
  onSelect,
}: {
  today: DateKey;
  trained: Set<DateKey>;
  weekStartsOn: 0 | 1;
  selected: DateKey | null;
  onSelect: (date: DateKey | null) => void;
}) {
  const { colors } = useTheme();
  const [month, setMonth] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }));
  const move = (delta: number) =>
    setMonth(({ year, month: m }) => {
      const index = year * 12 + m - 1 + delta;
      return { year: Math.floor(index / 12), month: (index % 12) + 1 };
    });
  const names = Array.from({ length: 7 }, (_, i) => WEEKDAYS[(i + weekStartsOn) % 7]);
  return (
    <Panel style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="left" label="Previous month" onPress={() => move(-1)} />
        <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>
          {monthName(month.month)} {month.year}
        </Text>
        <IconButton icon="right" label="Next month" onPress={() => move(1)} />
      </View>
      <View style={styles.week}>
        {names.map((n) => (
          <Text key={n} variant="small" quiet style={styles.head}>
            {n.slice(0, 2)}
          </Text>
        ))}
      </View>
      {monthGrid(month.year, month.month, weekStartsOn).map((week, i) => (
        <View key={i} style={styles.week}>
          {week.map((date, j) => (
            <Pressable
              key={date ?? j}
              disabled={!date}
              accessibilityRole="button"
              accessibilityLabel={date ? `${formatDate(date)}${trained.has(date) ? ', trained' : ''}` : undefined}
              accessibilityState={{ selected: selected === date }}
              onPress={() => onSelect(selected === date ? null : date)}
              style={[
                styles.day,
                selected === date && { backgroundColor: colors.control },
                date === today && { borderColor: colors.quiet, borderWidth: 1 },
              ]}>
              {date && <Text variant="small">{Number(date.slice(8))}</Text>}
              {date && trained.has(date) && <Icon name="check" color={colors.accent} size={14} />}
            </Pressable>
          ))}
        </View>
      ))}
    </Panel>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row' },
  head: { flex: 1, textAlign: 'center' },
  day: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
});
