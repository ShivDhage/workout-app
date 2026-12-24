import { View } from 'react-native';

import { RangeBar } from '@/components/charts';
import { weekOf } from '@/domain/dates';
import { muscleNames } from '@/domain/muscles';
import { muscleSets, recovery, targetFor } from '@/domain/stats';
import { MUSCLES } from '@/domain/types';
import { useExercises, usePatchSetting, useSettings } from '@/state/data';
import { useNow, useSessions } from '@/state/session';
import { useToday } from '@/state/today';
import { Panel, Screen, Stepper } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export default function MusclesScreen() {
  const today = useToday();
  const { colors } = useTheme();
  const settings = useSettings();
  const sessions = useSessions();
  const exercises = useExercises();
  const patch = usePatchSetting();
  const now = useNow(false);
  if (!settings || !sessions || !exercises) return null;
  const week = weekOf(today, settings.weekStartsOn);
  const sets = muscleSets(sessions, exercises, week[0], week[6]);
  const ready = recovery(sessions, exercises, now);
  return (
    <Screen>
      <Text quiet>
        Hard sets this week against your range. A muscle that only helps counts as half a set. Recovery is an estimate
        from sets and time, not a measurement.
      </Text>
      {MUSCLES.map((muscle) => {
        const target = targetFor(muscle, settings.targets);
        const n = Math.round((sets.get(muscle) ?? 0) * 2) / 2;
        const part = ready.get(muscle);
        const set = (change: Partial<typeof target>) => {
          const next = { ...target, ...change };
          if (next.low < next.high) patch('volume_targets', { [muscle]: next });
        };
        return (
          <Panel key={muscle}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text variant="name" style={{ flex: 1 }}>
                {muscleNames([muscle])}
              </Text>
              <Text variant="small" quiet>
                {part == null || part >= 1 ? 'Recovered' : `About ${Math.round(part * 100)}% recovered`}
              </Text>
            </View>
            <RangeBar value={n} low={target.low} high={target.high} colour={colors.data.effort} />
            <Text variant="small" quiet>
              {n} sets, aiming for {target.low} to {target.high}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Stepper label="sets at least" value={target.low} min={0} max={40} onChange={(low) => set({ low })} />
              <Stepper label="sets at most" value={target.high} min={1} max={50} onChange={(high) => set({ high })} />
            </View>
          </Panel>
        );
      })}
    </Screen>
  );
}
