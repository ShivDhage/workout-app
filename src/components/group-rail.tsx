// The signature layout: exercises in one panel, their icons joined by a line in the group colour.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/ui/icon';
import { useTheme } from '@/ui/theme';

export const ICON_SIZE = 40;
const ROW_PADDING = 8;
const CENTRE = ROW_PADDING + ICON_SIZE / 2;

export function RailRow({
  icon,
  colour,
  iconColour,
  first,
  last,
  children,
}: {
  icon: IconName;
  colour: string;
  iconColour: string;
  first: boolean;
  last: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.column}>
        {!first && <View style={[styles.line, { top: 0, height: CENTRE, backgroundColor: colour }]} />}
        {!last && <View style={[styles.line, { top: CENTRE, bottom: 0, backgroundColor: colour }]} />}
        <View style={[styles.circle, { backgroundColor: colour }]}>
          <Icon name={icon} color={iconColour} size={20} />
        </View>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}

export function useGroupColours(kind: string, index: number): { colour: string; iconColour: string; icon: IconName } {
  const { colors } = useTheme();
  if (kind === 'warmup') return { colour: colors.accent, iconColour: '#FFFFFF', icon: 'flame' };
  const [colour, iconColour] = colors.groups[index % colors.groups.length];
  return { colour, iconColour, icon: 'dumbbell' };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  column: { width: ICON_SIZE, alignItems: 'center' },
  line: { position: 'absolute', width: 4, left: ICON_SIZE / 2 - 2 },
  circle: {
    marginTop: ROW_PADDING,
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, paddingVertical: ROW_PADDING },
});
