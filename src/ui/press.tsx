import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/** A tappable surface that gives way a little under the finger. */
export function Press({ style, disabled, ...props }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  return (
    <Pressable
      disabled={disabled}
      {...props}
      style={({ pressed }) => [
        style,
        disabled && { opacity: 0.4 },
        pressed && { opacity: 0.75, transform: still ? [] : [{ scale: 0.97 }] },
      ]}
    />
  );
}
