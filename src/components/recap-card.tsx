import { View } from 'react-native';

import type { Muscle } from '@/domain/types';
import { Text } from '@/ui/text';
import { FONTS } from '@/ui/theme';

import { CoverFigure, CoverFill } from './cover';

export type Recap = {
  title: string;
  subtitle: string;
  numbers: { value: string; label: string }[];
  best: { name: string; value: string }[];
  muscles: Muscle[];
};

export const RECAP = { width: 1080, height: 1350 } as const;

/** Drawn at any scale, so the preview and the exported image are the same picture. */
export function RecapCard({ recap, scale, cover }: { recap: Recap; scale: number; cover: number }) {
  const s = (px: number) => px * scale;
  const words = (size: number, display = false, opacity = 1) => ({
    fontFamily: display ? FONTS.display : FONTS.semibold,
    fontSize: s(size),
    lineHeight: s(size * (display ? 1.05 : 1.3)),
    letterSpacing: 0,
    opacity,
  });
  const line = (text: string, size: number, display?: boolean, opacity?: number) => (
    <Text color="#FFFFFF" maxFontSizeMultiplier={1} numberOfLines={1} style={words(size, display, opacity)}>
      {text}
    </Text>
  );
  return (
    <View
      style={{
        width: s(RECAP.width),
        height: s(RECAP.height),
        padding: s(76),
        overflow: 'hidden',
        justifyContent: 'space-between',
      }}>
      <CoverFill cover={cover} />
      <View>
        {line(recap.subtitle, 36, false, 0.85)}
        {line(recap.title, 128, true)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: s(40) }}>
          {recap.numbers.map((n) => (
            <View key={n.label} style={{ width: '50%' }}>
              {line(n.value, 96, true)}
              {line(n.label, 32, false, 0.85)}
            </View>
          ))}
        </View>
        <CoverFigure muscles={recap.muscles} height={s(520)} />
      </View>
      {recap.best.length > 0 ? (
        <View style={{ backgroundColor: '#00000040', borderRadius: s(36), padding: s(36), gap: s(14) }}>
          {line('Best lifts', 32, false, 0.85)}
          {recap.best.map((b) => (
            <View key={b.name} style={{ flexDirection: 'row', gap: s(20), alignItems: 'baseline' }}>
              <View style={{ flex: 1 }}>{line(b.name, 40)}</View>
              {line(b.value, 52, true)}
            </View>
          ))}
        </View>
      ) : (
        <View />
      )}
    </View>
  );
}
