// A number that opens a keypad when tapped, with optional steppers that repeat while held.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { tap } from '@/platform/haptics';
import { Icon } from '@/ui/icon';
import { Text } from '@/ui/text';
import { FONTS, TOUCH, useTheme } from '@/ui/theme';

function StepButton({
  direction,
  label,
  onStep,
  big,
}: {
  direction: 1 | -1;
  label: string;
  onStep: (direction: 1 | -1) => void;
  big?: boolean;
}) {
  const { colors } = useTheme();
  const repeat = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(repeat.current);
  useEffect(() => () => clearInterval(repeat.current), []);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${direction > 0 ? 'More' : 'Less'} ${label}`}
      hitSlop={{ left: 6, right: 6 }}
      style={[styles.step, big && { width: 40, height: 76 }]}
      onPress={() => {
        tap();
        onStep(direction);
      }}
      onLongPress={() => {
        repeat.current = setInterval(() => onStep(direction), 120);
      }}
      onPressOut={stop}>
      <Icon name={direction > 0 ? 'plus' : 'minus'} color={colors.text} size={big ? 22 : 16} />
    </Pressable>
  );
}

export function NumberValue({
  label,
  value,
  display,
  onSet,
  onStep,
  highlight,
  big,
  quiet,
}: {
  label: string;
  value: number | null;
  display?: string;
  onSet: (value: number) => void;
  onStep?: (direction: 1 | -1) => void;
  highlight?: boolean;
  /** The set being logged: one large number with a wide button on each side of it. */
  big?: boolean;
  /** A set still to come. */
  quiet?: boolean;
}) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    const next = Number(draft?.replace(',', '.'));
    if (draft !== null && draft.trim() !== '' && Number.isFinite(next) && next >= 0) onSet(next);
    setDraft(null);
  };

  return (
    <View
      style={[
        styles.box,
        onStep && { backgroundColor: highlight ? colors.accentSoft : colors.control },
        big && styles.bigBox,
      ]}>
      {onStep && <StepButton direction={-1} label={label} onStep={onStep} big={big} />}
      {draft !== null ? (
        <TextInput
          autoFocus
          selectTextOnFocus
          accessibilityLabel={label}
          keyboardType="decimal-pad"
          returnKeyType="done"
          value={draft}
          onChangeText={setDraft}
          onBlur={commit}
          onSubmitEditing={commit}
          style={[styles.value, styles.input, { color: colors.text }, big && { fontSize: 42, minHeight: 76 }]}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${display ?? value ?? 'none'}. Edit`}
          style={styles.value}
          onPress={() => setDraft(value == null ? '' : String(value))}>
          <Text
            variant={big ? 'display' : 'number'}
            quiet={quiet}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={big && { textAlign: 'center' }}>
            {display ?? value ?? '–'}
          </Text>
        </Pressable>
      )}
      {onStep && <StepButton direction={1} label={label} onStep={onStep} big={big} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderCurve: 'continuous', flex: 1 },
  bigBox: { borderRadius: 18, minHeight: 76 },
  step: { width: 32, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center' },
  input: { fontFamily: FONTS.display, fontSize: 24, textAlign: 'center', padding: 0 },
});
