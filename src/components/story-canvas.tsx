// The story image, drawn on its own rather than screenshotted. `scale` turns output pixels into points.
import { Image, StyleSheet, Text, View, type TextStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { CARD_PAD, cardHeight, GROUP_GAP, PANEL_PAD, STORY, type Density, type StoryGroup } from '@/domain/story';
import { Icon } from '@/ui/icon';
import { FONTS, PALETTES } from '@/ui/theme';

export const BACKGROUNDS = [
  { name: 'Sunset', glow: '#F59B4C', from: '#C2255C', to: '#1C1A20' },
  { name: 'Ocean', glow: '#4FD1C5', from: '#2B6CB0', to: '#171A2B' },
  { name: 'Violet', glow: '#E879F9', from: '#6D28D9', to: '#17122B' },
  { name: 'Graphite', glow: '#6B6875', from: '#35323F', to: '#111015' },
] as const;

type Scaled = (px: number) => number;

function Words({
  s,
  size,
  font,
  colour,
  style,
  children,
}: {
  s: Scaled;
  size: number;
  font: string;
  colour: string;
  style?: TextStyle;
  children: string;
}) {
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      style={[
        { fontFamily: font, fontSize: s(size), lineHeight: s(size * 1.18), color: colour, includeFontPadding: false },
        style,
      ]}>
      {children}
    </Text>
  );
}

export type CardOptions = { card: 'light' | 'dark'; mode: 'planned' | 'completed'; weights: boolean };

function Card({
  s,
  groups,
  density,
  options,
}: {
  s: Scaled;
  groups: StoryGroup[];
  density: Density;
  options: CardOptions;
}) {
  const colours = PALETTES[options.card];
  return (
    <View
      style={{
        width: s(STORY.cardWidth),
        height: s(cardHeight(groups, density)),
        padding: s(CARD_PAD),
        gap: s(GROUP_GAP),
        borderRadius: s(40),
        backgroundColor: colours.background,
      }}>
      {groups.map((group, g) => {
        const [colour, ink] =
          group.kind === 'warmup'
            ? [colours.accent, '#FFFFFF']
            : colours.groups[group.colourIndex % colours.groups.length];
        return (
          <View
            key={`${group.key}-${g}`}
            style={{
              paddingVertical: s(PANEL_PAD),
              paddingHorizontal: s(20),
              borderRadius: s(30),
              backgroundColor: colours.panel,
            }}>
            {group.rows.map((row, i) => (
              <View key={i} style={{ height: s(density.row), flexDirection: 'row', alignItems: 'center', gap: s(22) }}>
                <View
                  style={{
                    width: s(density.icon),
                    height: s(density.row),
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {i > 0 && (
                    <View
                      style={{
                        position: 'absolute',
                        top: 0,
                        height: s(density.row / 2),
                        width: s(6),
                        backgroundColor: colour,
                      }}
                    />
                  )}
                  {i < group.rows.length - 1 && (
                    <View
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        height: s(density.row / 2),
                        width: s(6),
                        backgroundColor: colour,
                      }}
                    />
                  )}
                  <View
                    style={{
                      width: s(density.icon),
                      height: s(density.icon),
                      borderRadius: s(density.icon / 2),
                      backgroundColor: colour,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Icon
                      name={group.kind === 'warmup' ? 'flame' : 'dumbbell'}
                      color={ink}
                      size={s(density.icon * 0.55)}
                    />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Words s={s} size={density.name} font={FONTS.semibold} colour={colours.text}>
                    {row.title}
                  </Words>
                  <Words s={s} size={density.detail} font={FONTS.regular} colour={colours.quiet}>
                    {options.weights && row.weight ? `${row.detail} · ${row.weight}` : row.detail}
                  </Words>
                </View>
                <View
                  style={{
                    width: s(48),
                    height: s(48),
                    borderRadius: s(24),
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: options.mode === 'completed' && row.done ? 0 : s(4),
                    borderColor: colours.body,
                    backgroundColor: options.mode === 'completed' && row.done ? colours.accent : 'transparent',
                  }}>
                  {options.mode === 'completed' && row.done && <Icon name="check" color="#FFFFFF" size={s(30)} />}
                </View>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

export type StoryCanvasProps = {
  scale: number;
  groups: StoryGroup[];
  density: Density;
  options: CardOptions;
  day: string;
  title: string;
  subtitle: string;
  handle: string;
  background: number;
  photoUri: string | null;
  dim: number;
  onPhotoLoad?: () => void;
};

export function StoryCanvas({
  scale,
  groups,
  density,
  options,
  day,
  title,
  subtitle,
  handle,
  background,
  photoUri,
  dim,
  onPhotoLoad,
}: StoryCanvasProps) {
  const s: Scaled = (px) => px * scale;
  const bg = BACKGROUNDS[background] ?? BACKGROUNDS[0];
  const width = s(STORY.width);
  const height = s(STORY.height);
  return (
    <View collapsable={false} style={{ width, height, backgroundColor: bg.to, overflow: 'hidden' }}>
      {photoUri ? (
        <>
          <Image
            source={{ uri: photoUri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onLoadEnd={onPhotoLoad}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dim})` }]} />
        </>
      ) : (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="base" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={bg.from} />
              <Stop offset="0.6" stopColor={bg.to} />
            </LinearGradient>
            <RadialGradient id="glow" cx="90%" cy="0%" r="65%">
              <Stop offset="0" stopColor={bg.glow} stopOpacity="1" />
              <Stop offset="1" stopColor={bg.glow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width={width} height={height} fill="url(#base)" />
          <Rect width={width} height={height} fill="url(#glow)" />
        </Svg>
      )}
      <View
        style={{
          position: 'absolute',
          top: s(STORY.safe),
          bottom: s(STORY.safe),
          left: s((STORY.width - STORY.cardWidth) / 2),
          width: s(STORY.cardWidth),
          justifyContent: 'center',
        }}>
        <View style={{ paddingBottom: s(24) }}>
          <Words s={s} size={36} font={FONTS.semibold} colour="#FFFFFF">
            {day}
          </Words>
          <Words s={s} size={104} font={FONTS.display} colour="#FFFFFF">
            {title}
          </Words>
          <Words s={s} size={32} font={FONTS.regular} colour="#FFFFFF">
            {subtitle}
          </Words>
        </View>
        <Card s={s} groups={groups} density={density} options={options} />
        {handle !== '' && (
          <Words
            s={s}
            size={36}
            font={FONTS.semibold}
            colour="#FFFFFF"
            style={{ textAlign: 'center', marginTop: s(36) }}>
            {handle}
          </Words>
        )}
      </View>
    </View>
  );
}

/** The card alone on a transparent background, for use as a sticker. */
export function StoryCard({
  scale,
  groups,
  density,
  options,
}: {
  scale: number;
  groups: StoryGroup[];
  density: Density;
  options: CardOptions;
}) {
  return (
    <View collapsable={false} style={{ width: STORY.cardWidth * scale, height: cardHeight(groups, density) * scale }}>
      <Card s={(px) => px * scale} groups={groups} density={density} options={options} />
    </View>
  );
}
