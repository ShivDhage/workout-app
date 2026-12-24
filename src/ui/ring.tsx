import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from './theme';

const Arc = Animated.createAnimatedComponent(Circle);

/** Progress towards a goal, from 0 to 1. The middle holds the number. */
export function Ring({
  part,
  size = 96,
  width = 10,
  colour,
  track,
  children,
}: {
  part: number;
  size?: number;
  width?: number;
  colour: string;
  track?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const radius = (size - width) / 2;
  const length = 2 * Math.PI * radius;
  const target = Math.min(1, Math.max(0, part));
  const shown = useSharedValue(still ? target : 0);
  useEffect(() => {
    shown.set(still ? target : withTiming(target, { duration: 700 }));
  }, [target, still, shown]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - shown.get()) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={track ?? colors.control}
          strokeWidth={width}
          fill="none"
        />
        {target > 0 && (
          <Arc
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colour}
            strokeWidth={width}
            strokeLinecap="round"
            strokeDasharray={[length, length]}
            animatedProps={animatedProps}
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      {children}
    </View>
  );
}
