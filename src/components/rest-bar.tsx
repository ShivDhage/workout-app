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
  const part = session.restSeconds ? Math.min(1, left / session.restSeconds) : 0;
  return (
    <View style={[styles.bar, { backgroundColor: colors.panel, borderColor: colors.border, bottom }]}>
      <View aria-hidden style={[styles.drain, { width: `${part * 100}%`, backgroundColor: colors.accent }]} />
      <View style={{ flex: 1 }} accessible accessibilityLabel={`Rest, ${left} seconds left`}>
        <Text variant="eyebrow" quiet>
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
    maxWidth: 616,
    marginHorizontal: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
    paddingTop: 16,
    borderRadius: 24,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
  },
  drain: { position: 'absolute', top: 0, left: 0, height: 4 },
});
