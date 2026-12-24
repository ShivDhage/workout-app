// The bold surface of the app: a gradient cover that lights up the muscles a workout trains.
import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { BODY_SLUG } from '@/domain/muscles';
import type { Exercise, Muscle, Workout } from '@/domain/types';
import { BodyFigure } from '@/platform/body-figure';
import { Icon, type IconName } from '@/ui/icon';
import { Press } from '@/ui/press';
import { Text } from '@/ui/text';
import { COVERS, RADIUS } from '@/ui/theme';

const INK = '#FFFFFF';
const BACK: Muscle[] = ['lats', 'middle back', 'lower back', 'traps', 'glutes', 'hamstrings', 'triceps'];

/** All muscles a workout trains, for the figure on its cover. */
export function coverMuscles(workout: Workout, exercises: Map<string, Exercise>): Muscle[] {
  return workout.groups
    .filter((g) => g.kind !== 'warmup')
    .flatMap((g) => g.exercises.flatMap((e) => exercises.get(e.exerciseId)?.primaryMuscles ?? []));
}

export const coverOf = (workout: Pick<Workout, 'sortOrder'>) => Math.abs(workout.sortOrder) % COVERS.length;

export function CoverFill({ cover }: { cover: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [from, to, glow] = COVERS[cover % COVERS.length];
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
        <RadialGradient id={`g${id}`} cx="100%" cy="0%" r="70%">
          <Stop offset="0" stopColor={glow} stopOpacity="0.75" />
          <Stop offset="1" stopColor={glow} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#b${id})`} />
      <Rect width="100%" height="100%" fill={`url(#g${id})`} />
    </Svg>
  );
}

/** Shows whichever side has more of the trained muscles. */
export function CoverFigure({ muscles, height }: { muscles: Muscle[]; height: number }) {
  if (muscles.length === 0) return null;
  const back = muscles.filter((m) => BACK.includes(m)).length > muscles.length / 2;
  const data = [...new Set(muscles.map((m) => BODY_SLUG[m]))].map((slug) => ({ slug, intensity: 1 }));
  return (
    <View aria-hidden style={{ pointerEvents: 'none' }}>
      <BodyFigure side={back ? 'back' : 'front'} data={data} colors={[INK]} fill="#FFFFFF38" height={height} />
    </View>
  );
}

export function Cover({
  cover = 0,
  eyebrow,
  title,
  facts,
  muscles = [],
  children,
  style,
}: {
  cover?: number;
  eyebrow?: string;
  title: string;
  facts: { icon: IconName; text: string }[];
  muscles?: Muscle[];
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.cover, style]}>
      <CoverFill cover={cover} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, gap: 12, justifyContent: 'space-between' }}>
          <View>
            {eyebrow ? (
              <Text variant="eyebrow" color="#FFFFFFD9">
                {eyebrow}
              </Text>
            ) : null}
            <Text variant="display" color={INK} accessibilityRole="header">
              {title}
            </Text>
          </View>
          <View style={{ gap: 6 }}>
            {facts
              .filter((f) => f.text)
              .map((f) => (
                <View key={f.text} style={styles.fact}>
                  <Icon name={f.icon} color={INK} size={15} />
                  <Text variant="label" color={INK} style={{ flexShrink: 1 }}>
                    {f.text}
                  </Text>
                </View>
              ))}
          </View>
        </View>
        <CoverFigure muscles={muscles} height={190} />
      </View>
      {children}
    </View>
  );
}

/** The white button that sits on a cover. */
export function CoverButton({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" onPress={onPress} style={styles.button}>
      <Icon name={icon} color="#16151B" size={18} />
      <Text variant="name" color="#16151B">
        {label}
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  cover: { borderRadius: 30, borderCurve: 'continuous', overflow: 'hidden', padding: 20, gap: 16 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: {
    minHeight: 58,
    borderRadius: RADIUS.button + 2,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
