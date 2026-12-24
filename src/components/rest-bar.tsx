import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatClock } from '@/domain/dates';
import { adjustRest, type Session } from '@/domain/session';
import { chime } from '@/platform/chime';
import { buzz } from '@/platform/haptics';
import { useSettings } from '@/state/data';
import { useRest } from '@/state/session';
import { Button } from '@/ui/controls';
import { Ring } from '@/ui/ring';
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
  const settings = useSettings();
  const before = useRef(0);
  useEffect(() => {
    // Only when it ran out on screen. Skipping clears the end time, and coming back later is not news.
    if (before.current > 0 && before.current <= 2 && left === 0 && session.restEndsAt && settings?.timerSound) {
      chime('go');
      buzz();
    }
    before.current = left;
  }, [left, session.restEndsAt, settings?.timerSound]);
  if (left === 0) return null;
  const part = session.restSeconds ? Math.min(1, left / session.restSeconds) : 0;
  const next = session.exercises.find((e) => e.id === session.currentId);
  return (
    <View style={[styles.bar, { backgroundColor: colors.control, bottom }]}>
      <View style={styles.row} accessible accessibilityLabel={`Rest, ${left} seconds left`}>
        <Ring part={part} size={84} width={8} colour={colors.data.time} track={colors.raised}>
          <Text variant="heading">{formatClock(left)}</Text>
        </Ring>
        <View style={{ flex: 1 }}>
          <Text variant="eyebrow" quiet>
            Rest
          </Text>
          {next && (
            <>
              <Text variant="name" numberOfLines={2}>
                {next.name}
              </Text>
              <Text variant="small" quiet>
                Up next
              </Text>
            </>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button grow label="−15 s" onPress={() => update((s) => adjustRest(s, -15))} raised />
        <Button grow label="+15 s" onPress={() => update((s) => adjustRest(s, 15))} raised />
        <Button
          grow
          kind="primary"
          label="Skip"
          onPress={() => update((s) => ({ ...s, restEndsAt: null, restSeconds: null }))}
        />
      </View>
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
    gap: 12,
    padding: 14,
    borderRadius: 28,
    borderCurve: 'continuous',
    boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
