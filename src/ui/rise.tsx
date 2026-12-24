import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';

/** Brings a block in once when a screen opens. `order` staggers neighbours. */
export function Rise({ order = 0, children }: { order?: number; children: ReactNode }) {
  if (Platform.OS === 'web') return <>{children}</>;
  return (
    <Animated.View
      entering={FadeInDown.duration(320)
        .delay(Math.min(order, 6) * 45)
        .reduceMotion(ReduceMotion.System)}>
      {children}
    </Animated.View>
  );
}
