import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DEFAULT_PLATES, platesFor, type PlateSet } from '@/domain/tools';
import { formatNumber } from '@/domain/units';
import type { WeightUnit } from '@/domain/types';
import { usePatchSetting, useSetSetting, useSettings } from '@/state/data';
import { Choice, Panel, Screen, Segmented, Stepper } from '@/ui/controls';
import { NumberValue } from '@/components/number-value';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const BARS: Record<WeightUnit, string[]> = { lb: ['45', '35', '15', '0'], kg: ['20', '15', '7.5', '0'] };

/** One side of a loaded bar, biggest plate next to the collar. */
function Bar({ side, plates }: { side: number[]; plates: PlateSet['plates'] }) {
  const { colors } = useTheme();
  const top = Math.max(...plates.map((p) => p.weight));
  const tones = [colors.data.effort, colors.data.time, colors.data.good, colors.data.days, colors.quiet];
  return (
    <View aria-hidden style={{ height: 150, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 70, height: 12, backgroundColor: colors.raised, borderRadius: 3 }} />
      <View style={{ width: 10, height: 34, backgroundColor: colors.quiet, borderRadius: 3 }} />
      {side.map((weight, i) => {
        const size = 48 + 92 * Math.sqrt(weight / top);
        return (
          <View
            key={i}
            style={{
              width: 22,
              height: size,
              marginLeft: 3,
              borderRadius: 5,
              backgroundColor: tones[plates.findIndex((p) => p.weight === weight) % tones.length],
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text variant="small" color="#FFFFFF" style={{ width: 40, textAlign: 'center', fontSize: 11 }}>
              {formatNumber(weight)}
            </Text>
          </View>
        );
      })}
      <View style={{ width: 40, height: 12, marginLeft: 3, backgroundColor: colors.raised, borderRadius: 3 }} />
    </View>
  );
}

export default function PlatesScreen() {
  const params = useLocalSearchParams<{ weight?: string; unit?: WeightUnit }>();
  const settings = useSettings();
  const setSetting = useSetSetting();
  const patch = usePatchSetting();
  const [picked, setPicked] = useState<WeightUnit | null>(params.unit ?? null);
  const [weight, setWeight] = useState<number | null>(Number(params.weight) || null);
  if (!settings) return null;
  const unit = picked ?? settings.unit;
  const set = settings.plates[unit] ?? DEFAULT_PLATES[unit];
  const target = weight ?? (unit === 'lb' ? 135 : 60);
  const { side, total } = platesFor(target, set);
  const save = (next: PlateSet) => {
    const { gym, gyms } = settings;
    if (!gym) {
      patch('plates', { [unit]: next });
      return;
    }
    setSetting(
      'gyms',
      JSON.stringify(gyms.map((g) => (g.id === gym.id ? { ...g, plates: { ...g.plates, [unit]: next } } : g))),
    );
  };
  return (
    <Screen>
      <Panel>
        <Segmented
          hideLabel
          label="Unit"
          options={['lb', 'kg'] as const}
          names={{ lb: 'lb', kg: 'kg' }}
          value={unit}
          onChange={(u) => {
            setPicked(u);
            setWeight(null);
          }}
        />
        <NumberValue
          big
          highlight
          label="target weight"
          value={target}
          onSet={setWeight}
          onStep={(d) => setWeight(Math.max(0, target + d * (unit === 'lb' ? 5 : 2.5)))}
        />
        <Bar side={side} plates={set.plates} />
        <View accessible style={{ alignItems: 'center', gap: 2 }}>
          <Text variant="heading">{side.length ? side.map(formatNumber).join(' + ') : 'Just the bar'}</Text>
          <Text quiet>
            {side.length ? 'on each side' : ''}
            {total !== target
              ? `${side.length ? '. ' : ''}The closest your plates allow is ${formatNumber(total)} ${unit}.`
              : ''}
          </Text>
        </View>
      </Panel>
      <Panel>
        <Choice
          label={`Bar (${unit})`}
          options={BARS[unit]}
          names={{ '0': 'No bar' }}
          value={String(set.bar)}
          onChange={(bar) => bar && save({ ...set, bar: Number(bar) })}
        />
        <Text variant="label" quiet>
          Pairs of plates {settings.gym ? `at ${settings.gym.name}` : 'you have'}
        </Text>
        {set.plates.map((plate) => (
          <View key={plate.weight} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text variant="number" style={{ flex: 1 }}>
              {formatNumber(plate.weight)} {unit}
            </Text>
            <Stepper
              label={`pairs of ${formatNumber(plate.weight)}`}
              value={plate.pairs}
              min={0}
              max={10}
              onChange={(pairs) =>
                save({ ...set, plates: set.plates.map((p) => (p.weight === plate.weight ? { ...p, pairs } : p)) })
              }
            />
          </View>
        ))}
      </Panel>
    </Screen>
  );
}
