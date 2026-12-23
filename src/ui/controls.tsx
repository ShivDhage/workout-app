import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewProps,
  type TextInputProps,
} from 'react-native';

import { tap } from '@/platform/haptics';

import { Icon, type IconName } from './icon';
import { Text } from './text';
import { FONTS, TOUCH, useTheme } from './theme';

export function Screen({ children, contentContainerStyle, ...props }: ScrollViewProps) {
  const { colors } = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.screen, contentContainerStyle]}
      {...props}>
      {children}
    </ScrollView>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: object }) {
  const { colors } = useTheme();
  return <View style={[styles.panel, { backgroundColor: colors.panel }, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  kind = 'secondary',
  icon,
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  icon?: IconName;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const primary = kind === 'primary';
  const color = primary ? '#FFFFFF' : kind === 'danger' ? '#F2557A' : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? colors.accent : colors.control, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}>
      {icon && <Icon name={icon} color={color} size={18} />}
      <Text variant="label" color={color} style={{ textAlign: 'center' }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { opacity: disabled ? 0.3 : pressed ? 0.5 : 1 }]}>
      <Icon name={icon} color={colors.quiet} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? colors.accent : colors.control }]}>
      {selected && <Icon name="check" color="#FFFFFF" size={14} />}
      <Text variant="label" color={selected ? '#FFFFFF' : colors.text}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A row of choices. With `clearable`, tapping the selected one clears it. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  clearable,
  names,
}: {
  label: string;
  options: readonly T[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  clearable?: boolean;
  names?: Partial<Record<T, string>>;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" quiet>
        {label}
      </Text>
      <View style={styles.wrap}>
        {options.map((option) => (
          <Chip
            key={option}
            label={names?.[option] ?? option.charAt(0).toUpperCase() + option.slice(1)}
            selected={value === option}
            onPress={() => onChange(clearable && value === option ? undefined : option)}
          />
        ))}
      </View>
    </View>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" quiet>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        maxFontSizeMultiplier={1.3}
        placeholderTextColor={colors.quiet}
        {...props}
        style={[styles.input, { backgroundColor: colors.control, color: colors.text }, style]}
      />
    </View>
  );
}

/** Edits locally and hands the text back when the field is left, so each keystroke is not a database write. */
export function CommitField({
  value,
  onCommit,
  ...props
}: Omit<React.ComponentProps<typeof Field>, 'value'> & { value: string; onCommit: (text: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Field
      {...props}
      value={draft ?? value}
      onChangeText={setDraft}
      onEndEditing={() => {
        if (draft !== null && draft !== value) onCommit(draft);
        setDraft(null);
      }}
      onBlur={() => {
        if (draft !== null && draft !== value) onCommit(draft);
        setDraft(null);
      }}
    />
  );
}

export function Stepper({
  label,
  value,
  display,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
}: {
  label: string;
  value: number;
  display?: string;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
}) {
  const { colors } = useTheme();
  const change = (delta: number) => {
    const next = Math.min(max, Math.max(min, Math.round((value + delta) * 100) / 100));
    if (next === value) return;
    tap();
    onChange(next);
  };
  return (
    <View style={[styles.stepper, { backgroundColor: colors.control }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Less ${label}`}
        onPress={() => change(-step)}
        style={styles.stepButton}>
        <Icon name="minus" color={colors.text} size={18} />
      </Pressable>
      <Text
        variant="number"
        accessibilityLabel={`${display ?? value} ${label}`}
        style={{ minWidth: 44, textAlign: 'center' }}>
        {display ?? value}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`More ${label}`}
        onPress={() => change(step)}
        style={styles.stepButton}>
        <Icon name="plus" color={colors.text} size={18} />
      </Pressable>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { padding: 16, gap: 10, paddingBottom: 48 },
  panel: { borderRadius: 18, padding: 12, gap: 10 },
  button: {
    minHeight: TOUCH,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  iconButton: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  chip: {
    minHeight: TOUCH,
    borderRadius: 24,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    minHeight: TOUCH,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 16,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 12 },
  stepButton: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
