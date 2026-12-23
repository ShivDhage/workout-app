import { StyleSheet, View } from 'react-native';

import { formatClock } from '@/domain/dates';
import { adjustRest, type Session } from '@/domain/session';
import { useRest } from '@/state/session';
import { Button } from '@/ui/controls';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

export function RestBar({
  session,
  update,
  bottom,
}: {
  session: Session;
  update: (change: (s: Session) => Session) => void;
  bottom: number;
}) {
  const { colors } = useTheme();
  const { left } = useRest(session);
  if (left === 0) return null;
  return (
    <View style={[styles.bar, { backgroundColor: colors.control, bottom }]}>
      <View style={{ flex: 1 }} accessible accessibilityLabel={`Rest, ${left} seconds left`}>
        <Text variant="small" quiet>
          Rest
        </Text>
        <Text variant="title">{formatClock(left)}</Text>
      </View>
      <Button label="−15" onPress={() => update((s) => adjustRest(s, -15))} />
      <Button label="+15" onPress={() => update((s) => adjustRest(s, 15))} />
      <Button
        kind="primary"
        label="Skip"
        onPress={() => update((s) => ({ ...s, restEndsAt: null, restSeconds: null }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 18,
    elevation: 6,
  },
});
