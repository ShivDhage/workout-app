// The one bold surface: today's workout on the same sunset as the story image.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Press } from '@/ui/press';
import { Icon, type IconName } from '@/ui/icon';
import { Text } from '@/ui/text';
import { RADIUS } from '@/ui/theme';

const INK = '#FFFFFF';

export function Hero({
  eyebrow,
  title,
  facts,
  children,
}: {
  eyebrow?: string;
  title: string;
  facts: { icon: IconName; text: string }[];
  children?: ReactNode;
}) {
  return (
    <View style={styles.hero}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="heroBase" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#B21E55" />
            <Stop offset="1" stopColor="#3B1546" />
          </LinearGradient>
          <RadialGradient id="heroGlow" cx="100%" cy="0%" r="75%">
            <Stop offset="0" stopColor="#F59B4C" stopOpacity="0.95" />
            <Stop offset="1" stopColor="#F59B4C" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#heroBase)" />
        <Rect width="100%" height="100%" fill="url(#heroGlow)" />
      </Svg>
      <View>
        {eyebrow ? (
          <Text variant="eyebrow" color={INK}>
            {eyebrow}
          </Text>
        ) : null}
        <Text variant="display" color={INK} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <View style={styles.facts}>
        {facts
          .filter((f) => f.text)
          .map((f) => (
            <View key={f.text} style={styles.fact}>
              <Icon name={f.icon} color={INK} size={14} />
              <Text variant="label" color={INK}>
                {f.text}
              </Text>
            </View>
          ))}
      </View>
      {children}
    </View>
  );
}

/** The white button that sits on the hero. */
export function HeroButton({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  return (
    <Press accessibilityRole="button" onPress={onPress} style={styles.button}>
      <Icon name={icon} color="#1B1A20" size={18} />
      <Text variant="name" color="#1B1A20">
        {label}
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: 20,
    gap: 14,
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#00000040',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  button: {
    minHeight: 56,
    borderRadius: RADIUS.button,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
