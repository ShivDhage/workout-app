import { View } from 'react-native';

import { addDays } from '@/domain/dates';
import type { Session } from '@/domain/session';
import { muscleSets, split } from '@/domain/stats';
import type { Exercise } from '@/domain/types';
import { formatNumber } from '@/domain/units';
import { useToday } from '@/state/today';
import { Panel } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

/** How the last four weeks of sets divide over the body. */
export function MuscleSplit({ sessions, exercises }: { sessions: Session[]; exercises: Map<string, Exercise> }) {
  const { colors } = useTheme();
  const today = useToday();
  const parts = split(muscleSets(sessions, exercises, addDays(today, -27), today));
  const most = Math.max(...parts.map((p) => p.share));
  if (most === 0)
    return (
      <Panel>
        <Text quiet>Nothing logged in the last 4 weeks.</Text>
      </Panel>
    );
  return (
    <Panel>
      {parts.map((p) => (
        <View
          key={p.region}
          accessible
          accessibilityLabel={`${p.region}: ${Math.round(p.share * 100)}%, ${formatNumber(p.sets)} sets`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text variant="label" style={{ width: 78 }}>
            {p.region}
          </Text>
          <View style={{ flex: 1 }}>
            <View
              style={{
                height: 14,
                minWidth: 2,
                width: `${(p.share / most) * 100}%`,
                borderTopRightRadius: 4,
                borderBottomRightRadius: 4,
                backgroundColor: p.share ? colors.data.effort : colors.control,
              }}
            />
          </View>
          <Text variant="label" quiet style={{ width: 40, textAlign: 'right' }}>
            {Math.round(p.share * 100)}%
          </Text>
        </View>
      ))}
    </Panel>
  );
}
