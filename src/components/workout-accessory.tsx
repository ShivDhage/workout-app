// Shown in the tab bar while a workout is running.
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { formatClock } from '@/domain/dates';
import type { Session } from '@/domain/session';
import { useRest } from '@/state/session';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { TOUCH, useTheme } from '@/ui/theme';

export function WorkoutAccessory({ session }: { session: Session }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { now, left } = useRest(session);
  const current = session.exercises.find((e) => e.id === session.currentId);
  const time =
    left > 0 ? `Rest ${formatClock(left)}` : formatClock((now - new Date(session.startedAt).getTime()) / 1000);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Back to ${session.name}`}
      onPress={() => router.push('/session')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: TOUCH }}>
      <Icon name="dumbbell" color={colors.accentText} size={18} />
      <View style={{ flex: 1 }}>
        <Text variant="label" numberOfLines={1}>
          {current?.name ?? session.name}
        </Text>
      </View>
      <Text variant="number">{time}</Text>
    </Pressable>
  );
}
