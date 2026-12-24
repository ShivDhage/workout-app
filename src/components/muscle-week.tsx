import { View } from 'react-native';

import { weekOf } from '@/domain/dates';
import { muscleNames } from '@/domain/muscles';
import type { Session } from '@/domain/session';
import { muscleSets, targetFor, toBodyMap, volumeLevel } from '@/domain/stats';
import { MUSCLES, type Exercise } from '@/domain/types';
import { BodyFigure } from '@/platform/body-figure';
import type { Settings } from '@/state/data';
import { useToday } from '@/state/today';
import { Panel } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

/** Under half the target, under it, in range, above it. One hue from quiet to strong. */
export function useLevelColours() {
  const { colors, scheme } = useTheme();
  return scheme === 'dark'
    ? ['#6B2A42', '#A83158', colors.data.effort, '#FFB3C6']
    : ['#F3B4C5', '#E3708F', colors.data.effort, '#7A1233'];
}
const LEVELS = ['Started', 'Close', 'On target', 'Above'];

export function MuscleWeek({
  sessions,
  exercises,
  settings,
}: {
  sessions: Session[];
  exercises: Map<string, Exercise>;
  settings: Settings;
}) {
  const today = useToday();
  const { colors } = useTheme();
  const steps = useLevelColours();
  const week = weekOf(today, settings.weekStartsOn);
  const sets = muscleSets(sessions, exercises, week[0], week[6]);
  const levels = new Map(MUSCLES.map((m) => [m, volumeLevel(sets.get(m) ?? 0, targetFor(m, settings.targets))]));
  const top = [...sets].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const data = toBodyMap(levels);
  return (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View aria-hidden style={{ flexDirection: 'row' }}>
          {(['front', 'back'] as const).map((side) => (
            <BodyFigure key={side} side={side} data={data} colors={steps} fill={colors.body} height={210} />
          ))}
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          {top.length === 0 && (
            <Text variant="small" quiet>
              Nothing yet this week.
            </Text>
          )}
          {top.map(([muscle, n]) => (
            <View key={muscle} accessible>
              <Text variant="number">{Math.round(n * 2) / 2}</Text>
              <Text variant="small" quiet>
                {muscleNames([muscle])}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 }}>
        {steps.map((c, i) => (
          <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: c }} />
            <Text variant="small" quiet>
              {LEVELS[i]}
            </Text>
          </View>
        ))}
      </View>
    </Panel>
  );
}
