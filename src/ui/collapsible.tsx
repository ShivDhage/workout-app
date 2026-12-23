import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/** Grows to fit its content. Children are only mounted while open or closing, so media loads on demand. */
export function Collapsible({ open, children }: { open: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const height = useSharedValue(0);
  const [measured, setMeasured] = useState(0);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    height.set(
      withTiming(open ? measured : 0, { duration: 220 }, (done) => {
        'worklet';
        if (done && !open) scheduleOnRN(setMounted, false);
      }),
    );
  }, [open, measured, height]);

  const style = useAnimatedStyle(() => ({ height: height.get() }));
  if (!mounted) return null;
  return (
    <Animated.View style={[{ overflow: 'hidden' }, style]}>
      <View
        style={{ position: 'absolute', left: 0, right: 0 }}
        onLayout={(e) => setMeasured(e.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}
