import { Children, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tap } from '@/platform/haptics';

import { Icon, type IconName } from './icon';
import { Press } from './press';
import { Text } from './text';
import { FONTS, RADIUS, TOUCH, useTheme } from './theme';

/** Width that keeps lines readable on tablets and browsers. */
const COLUMN = { width: '100%', maxWidth: 640, alignSelf: 'center' } as const;

/** Space above and below a tab's own title. */
export function useTabInsets() {
  const insets = useSafeAreaInsets();
  return { top: insets.top + 8, bottom: Platform.OS === 'web' ? 40 : insets.bottom + 96 };
}

/** `tab` is for a tab's first screen, which has no navigation bar and places its own insets. */
export function Screen({ children, contentContainerStyle, tab, ...props }: ScrollViewProps & { tab?: boolean }) {
  const { colors } = useTheme();
  const insets = useTabInsets();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior={tab ? 'never' : 'automatic'}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.screen,
        COLUMN,
        tab && { paddingTop: insets.top, paddingBottom: insets.bottom },
        contentContainerStyle,
      ]}
      {...props}>
      {children}
    </ScrollView>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[styles.panel, { backgroundColor: colors.panel }, style]}>{children}</View>;
}

/** The large title at the top of a screen, with round actions beside it. */
export function Header({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        {eyebrow ? (
          <Text variant="eyebrow" color={colors.accentText}>
            {eyebrow}
          </Text>
        ) : null}
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text quiet>{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function SectionTitle({
  title,
  note,
  action,
  onAction,
}: {
  title: string;
  note?: string;
  action?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingTop: 14, paddingHorizontal: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </Text>
        {action && (
          <Press accessibilityRole="button" onPress={onAction} hitSlop={12}>
            <Text variant="label" color={colors.accentText}>
              {action}
            </Text>
          </Press>
        )}
      </View>
      {note ? (
        <Text variant="small" quiet>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'secondary',
  icon,
  disabled,
  grow,
  raised,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'plain';
  icon?: IconName;
  disabled?: boolean;
  grow?: boolean;
  /** For use on a control-coloured surface. */
  raised?: boolean;
}) {
  const { colors } = useTheme();
  const primary = kind === 'primary';
  const color = primary ? '#FFFFFF' : kind === 'danger' ? colors.danger : colors.text;
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        {
          backgroundColor: primary
            ? colors.accent
            : kind === 'secondary'
              ? raised
                ? colors.raised
                : colors.control
              : 'transparent',
        },
        primary && styles.primary,
        grow && { flex: 1 },
      ]}>
      {icon && <Icon name={icon} color={color} size={20} />}
      <Text variant={primary ? 'name' : 'label'} color={color} style={{ textAlign: 'center' }}>
        {label}
      </Text>
    </Press>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  disabled,
  kind = 'quiet',
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  kind?: 'quiet' | 'filled' | 'primary';
}) {
  const { colors } = useTheme();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.iconButton,
        kind !== 'quiet' && { backgroundColor: kind === 'primary' ? colors.accent : colors.control },
      ]}>
      <Icon
        name={icon}
        color={kind === 'primary' ? '#FFFFFF' : kind === 'filled' ? colors.text : colors.quiet}
        size={22}
      />
    </Press>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? colors.accent : colors.control }]}>
      {selected && <Icon name="check" color="#FFFFFF" size={14} />}
      <Text variant="label" color={selected ? '#FFFFFF' : colors.text}>
        {label}
      </Text>
    </Press>
  );
}

type ChoiceProps<T extends string> = {
  label: string;
  options: readonly T[];
  value: T | undefined;
  names?: Partial<Record<T, string>>;
};

const optionName = <T extends string>(option: T, names?: Partial<Record<T, string>>) =>
  names?.[option] ?? option.charAt(0).toUpperCase() + option.slice(1);

/** A row of choices. With `clearable`, tapping the selected one clears it. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  clearable,
  names,
}: ChoiceProps<T> & { onChange: (value: T | undefined) => void; clearable?: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" quiet>
        {label}
      </Text>
      <View style={styles.wrap}>
        {options.map((option) => (
          <Chip
            key={option}
            label={optionName(option, names)}
            selected={value === option}
            onPress={() => onChange(clearable && value === option ? undefined : option)}
          />
        ))}
      </View>
    </View>
  );
}

/** Two or three exclusive options in one track. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  names,
  hideLabel,
}: ChoiceProps<T> & { onChange: (value: T) => void; hideLabel?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }} accessibilityLabel={label}>
      {!hideLabel && (
        <Text variant="label" quiet>
          {label}
        </Text>
      )}
      <View style={[styles.track, { backgroundColor: colors.control }]}>
        {options.map((option) => {
          const selected = value === option;
          return (
            <Press
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChange(option)}
              style={[styles.segment, selected && { backgroundColor: colors.raised }]}>
              <Text variant="label" color={selected ? colors.text : colors.quiet} numberOfLines={1}>
                {optionName(option, names)}
              </Text>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

export function SwitchRow({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.switchRow}>
      <View style={{ flex: 1 }}>
        <Text variant="name">{label}</Text>
        {detail ? (
          <Text variant="small" quiet>
            {detail}
          </Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.control }}
      />
    </View>
  );
}

/** Rows that belong together, split by hairlines. */
export function ListGroup({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.group, { backgroundColor: colors.panel }]}>
      {rows.map((row, i) => (
        <View key={i} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
          {row}
        </View>
      ))}
    </View>
  );
}

export function ListRow({
  title,
  detail,
  value,
  icon,
  tint,
  leading,
  onPress,
  action,
}: {
  title: string;
  detail?: string;
  value?: string;
  icon?: IconName;
  tint?: string;
  leading?: ReactNode;
  onPress?: () => void;
  /** A small button at the end of the row. */
  action?: { icon: IconName; label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  const row = (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.listRow, action && { flex: 1 }, pressed && { backgroundColor: colors.control }]}>
      {icon && (
        <View style={[styles.tile, { backgroundColor: tint ?? colors.accent }]}>
          <Icon name={icon} color="#FFFFFF" size={18} />
        </View>
      )}
      {leading}
      <View style={{ flex: 1 }}>
        <Text variant="name">{title}</Text>
        {detail ? (
          <Text variant="small" quiet>
            {detail}
          </Text>
        ) : null}
      </View>
      {value ? <Text quiet>{value}</Text> : null}
      {onPress && !action && <Icon name="right" color={colors.quiet} size={16} />}
    </Pressable>
  );
  if (!action) return row;
  // Beside the row, not inside it: a button in a button is invisible to screen readers.
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 14 }}>
      {row}
      <IconButton icon={action.icon} label={action.label} onPress={action.onPress} />
    </View>
  );
}

/** Numbers worth a glance, two to a row. */
export function Stats({ items }: { items: { label: string; value: string }[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {items.map((item) => (
        <View
          key={item.label}
          accessible
          accessibilityLabel={`${item.label}: ${item.value}`}
          style={[styles.stat, { backgroundColor: colors.panel }]}>
          <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
            {item.value}
          </Text>
          <Text variant="small" quiet>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** A small card that opens something. Two to a row inside `Tiles`. */
export function Tile({
  icon,
  colour,
  title,
  value,
  detail,
  onPress,
}: {
  icon: IconName;
  colour: string;
  title: string;
  value: string;
  detail?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={[title, value, detail].filter(Boolean).join(', ')}
      onPress={onPress}
      style={[styles.stat, { backgroundColor: colors.panel, gap: 2 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 6 }}>
        <View style={[styles.tile, { backgroundColor: colour, width: 28, height: 28 }]}>
          <Icon name={icon} color="#FFFFFF" size={16} />
        </View>
        <Text variant="label" quiet numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Text>
      </View>
      <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {detail ? (
        <Text variant="small" quiet numberOfLines={2}>
          {detail}
        </Text>
      ) : null}
    </Press>
  );
}

export function Tiles({ children }: { children: ReactNode }) {
  return <View style={styles.wrap}>{children}</View>;
}

export function Empty({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} color={colors.accentText} size={32} />
      </View>
      <Text variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text quiet style={{ textAlign: 'center' }}>
        {text}
      </Text>
      <View style={{ alignSelf: 'stretch', gap: 8, paddingTop: 8 }}>{children}</View>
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
  screen: { padding: 16, gap: 12, paddingBottom: 48 },
  panel: { borderRadius: RADIUS.panel, borderCurve: 'continuous', padding: 16, gap: 12 },
  group: { borderRadius: RADIUS.panel, borderCurve: 'continuous', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 4, paddingBottom: 4 },
  button: {
    minHeight: TOUCH,
    borderRadius: RADIUS.button,
    borderCurve: 'continuous',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primary: { minHeight: 54 },
  iconButton: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: TOUCH,
    borderRadius: 24,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  track: { flexDirection: 'row', borderRadius: RADIUS.button, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: RADIUS.inner, alignItems: 'center', justifyContent: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOUCH },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  tile: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  stat: {
    flexGrow: 1,
    flexBasis: '40%',
    borderRadius: RADIUS.panel,
    borderCurve: 'continuous',
    padding: 16,
  },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 32, paddingHorizontal: 16 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  input: {
    minHeight: TOUCH,
    borderRadius: RADIUS.inner,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 16,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: RADIUS.inner },
  stepButton: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
