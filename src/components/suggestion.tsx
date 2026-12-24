import { View } from 'react-native';

import type { Suggestion } from '@/domain/coach';
import type { WeightUnit } from '@/domain/types';
import { formatNumber } from '@/domain/units';
import { Button } from '@/ui/controls';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { RADIUS, useTheme } from '@/ui/theme';

/** What to try today and why. The button is there only when it would change something. */
export function SuggestionNote({
  suggestion,
  unit,
  onUse,
}: {
  suggestion: Suggestion;
  unit: WeightUnit;
  onUse?: () => void;
}) {
  const { colors } = useTheme();
  const { kind, weights, reason } = suggestion;
  const shown = weights.every((w) => w === weights[0]) ? weights.slice(0, 1) : weights;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: RADIUS.button,
        backgroundColor: kind === 'hold' ? colors.control : colors.accentSoft,
      }}>
      <Icon name={kind === 'up' ? 'up' : kind === 'down' ? 'down' : 'target'} color={colors.accentText} size={20} />
      <View style={{ flex: 1 }}>
        {kind !== 'hold' && (
          <Text variant="name">
            Try {shown.map(formatNumber).join(', ')} {unit}
          </Text>
        )}
        <Text variant="small">{reason}</Text>
      </View>
      {onUse && <Button raised label="Use" onPress={onUse} />}
    </View>
  );
}
