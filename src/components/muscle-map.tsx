import { View } from 'react-native';

import { bodyMap, muscleNames } from '@/domain/muscles';
import type { Muscle } from '@/domain/types';
import { BodyFigure } from '@/platform/body-figure';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

function Legend({ colour, title, muscles }: { colour: string; title: string; muscles: Muscle[] }) {
  if (muscles.length === 0) return null;
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: colour }} />
        <Text variant="label">{title}</Text>
      </View>
      <Text variant="small">{muscleNames(muscles)}</Text>
    </View>
  );
}

export function MuscleMap({ primary, secondary }: { primary: Muscle[]; secondary: Muscle[] }) {
  const { colors } = useTheme();
  const data = bodyMap(primary, secondary);
  return (
    <View
      accessible
      accessibilityLabel={`Main muscles: ${muscleNames(primary)}. Also working: ${muscleNames(secondary) || 'none'}.`}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
      <View style={{ flexDirection: 'row' }}>
        {(['front', 'back'] as const).map((side) => (
          <BodyFigure
            key={side}
            side={side}
            data={data}
            colors={[colors.alsoWorking, colors.accent]}
            fill={colors.body}
          />
        ))}
      </View>
      <View style={{ flex: 1, minWidth: 100, gap: 8 }}>
        <Legend colour={colors.accent} title="Main" muscles={primary} />
        <Legend colour={colors.alsoWorking} title="Also working" muscles={secondary} />
      </View>
    </View>
  );
}
