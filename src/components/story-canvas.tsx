// The story image, drawn on its own rather than screenshotted. One card carries everything, so the
// full story and the sticker look the same. `scale` turns output pixels into points.
import { Image, StyleSheet, Text, View, type TextStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import {
  CARD_PAD,
  cardHeight,
  FOOTER,
  GROUP_GAP,
  HEADER,
  LABEL,
  PANEL_PAD,
  STORY,
  type Density,
  type StoryGroup,
  type StoryRow,
} from '@/domain/story';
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
export type CardHeading = { day: string; title: string; subtitle: string; handle: string; background: number };

function Row({
  s,
  row,
  density,
  options,
  colour,
  ink,
  above,
  below,
}: {
  s: Scaled;
  row: StoryRow;
  density: Density;
  options: CardOptions;
  colour: string;
  ink: string;
  /** Rail to the exercise above or below in the same block. */
  above: boolean;
  below: boolean;
}) {
  const colours = PALETTES[options.card];
  const finished = options.mode === 'completed';
  const rail = { position: 'absolute', width: s(6), height: s(density.row / 2), backgroundColor: colour } as const;
  return (
    <View style={{ height: s(density.row), flexDirection: 'row', alignItems: 'center', gap: s(20) }}>
      <View style={{ width: s(density.icon), height: s(density.row), alignItems: 'center', justifyContent: 'center' }}>
        {above && <View style={[rail, { top: 0 }]} />}
        {below && <View style={[rail, { bottom: 0 }]} />}
        <View
          style={{
            width: s(density.icon),
            height: s(density.icon),
            borderRadius: s(density.icon / 2),
            backgroundColor: colour,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name={row.kind === 'warmup' ? 'flame' : 'dumbbell'} color={ink} size={s(density.icon * 0.58)} />
        </View>
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: s(18) }}>
        <Words s={s} size={density.name} font={FONTS.semibold} colour={colours.text} style={{ flex: 1 }}>
          {row.title}
        </Words>
        <Words
          s={s}
          size={density.detail}
          font={FONTS.display}
          colour={colours.text}
          style={{ flexShrink: 0, maxWidth: s(390), textAlign: 'right' }}>
          {options.weights && row.weight ? `${row.detail} · ${row.weight}` : row.detail}
        </Words>
        {/* Only the finished card has ticks. Before a workout, empty circles would look unfinished. */}
        {finished && (
          <View
            style={{
              width: s(density.icon),
              height: s(density.icon),
              borderRadius: s(density.icon / 2),
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: row.done ? 0 : s(3),
              borderColor: colours.quiet,
              backgroundColor: row.done ? colours.accent : 'transparent',
            }}>
            {row.done && <Icon name="check" color="#FFFFFF" size={s(density.icon * 0.62)} />}
          </View>
        )}
      </View>
    </View>
  );
}

function Card({
  s,
  groups,
  density,
  options,
  heading,
}: {
  s: Scaled;
  groups: StoryGroup[];
  density: Density;
  options: CardOptions;
  heading: CardHeading;
}) {
  const colours = PALETTES[options.card];
  const bg = BACKGROUNDS[heading.background] ?? BACKGROUNDS[0];
  const footer = heading.handle !== '';
  // Long names get smaller type rather than being cut off.
  const titleSize = Math.max(56, Math.min(100, Math.floor(1850 / Math.max(1, heading.title.length))));
  return (
    <View
      style={{
        width: s(STORY.cardWidth),
        height: s(cardHeight(groups, density, footer)),
        borderRadius: s(48),
        overflow: 'hidden',
        backgroundColor: colours.background,
      }}>
      <View style={{ height: s(HEADER), justifyContent: 'center', paddingHorizontal: s(44) }}>
        <Svg width={s(STORY.cardWidth)} height={s(HEADER)} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="band" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={bg.from} />
              <Stop offset="1" stopColor={bg.to} />
            </LinearGradient>
            <RadialGradient id="shine" cx="100%" cy="0%" r="70%">
              <Stop offset="0" stopColor={bg.glow} stopOpacity="1" />
              <Stop offset="1" stopColor={bg.glow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect width={s(STORY.cardWidth)} height={s(HEADER)} fill="url(#band)" />
          <Rect width={s(STORY.cardWidth)} height={s(HEADER)} fill="url(#shine)" />
        </Svg>
        <Words s={s} size={30} font={FONTS.semibold} colour="#FFFFFF" style={{ letterSpacing: s(3) }}>
          {`${heading.day}${options.mode === 'completed' ? ' · Workout done' : ''}`.toUpperCase()}
        </Words>
        <Words s={s} size={titleSize} font={FONTS.display} colour="#FFFFFF">
          {heading.title}
        </Words>
        <Words s={s} size={30} font={FONTS.regular} colour="#FFFFFF">
          {heading.subtitle}
        </Words>
      </View>
      <View style={{ padding: s(CARD_PAD), gap: s(GROUP_GAP) }}>
        {groups.map((group, g) => {
          const [colour, ink] =
            group.colourIndex === null
              ? [colours.accent, '#FFFFFF']
              : colours.groups[group.colourIndex % colours.groups.length];
          return (
            <View
              key={`${group.key}-${g}`}
              style={{
                paddingVertical: s(PANEL_PAD),
                paddingHorizontal: s(22),
                borderRadius: s(30),
                backgroundColor: colours.panel,
              }}>
              {group.superset && (
                <View style={{ height: s(LABEL), justifyContent: 'center' }}>
                  <Words s={s} size={26} font={FONTS.semibold} colour={colours.quiet} style={{ letterSpacing: s(2) }}>
                    SUPERSET
                  </Words>
                </View>
              )}
              {group.rows.map((row, i) => (
                <Row
                  key={i}
                  s={s}
                  row={row}
                  density={density}
                  options={options}
                  colour={colour}
                  ink={ink}
                  above={i > 0}
                  below={i < group.rows.length - 1}
                />
              ))}
            </View>
          );
        })}
      </View>
      {footer && (
        <View style={{ height: s(FOOTER), alignItems: 'center', marginTop: s(-CARD_PAD / 2) }}>
          <Words s={s} size={32} font={FONTS.semibold} colour={colours.quiet}>
            {heading.handle}
          </Words>
        </View>
      )}
    </View>
  );
}

type CardProps = {
  scale: number;
  groups: StoryGroup[];
  density: Density;
  options: CardOptions;
  heading: CardHeading;
};

export type StoryCanvasProps = CardProps & { photoUri: string | null; dim: number; onPhotoLoad?: () => void };

export function StoryCanvas({
  scale,
  groups,
  density,
  options,
  heading,
  photoUri,
  dim,
  onPhotoLoad,
}: StoryCanvasProps) {
  const s: Scaled = (px) => px * scale;
  const bg = BACKGROUNDS[heading.background] ?? BACKGROUNDS[0];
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
        <Card s={s} groups={groups} density={density} options={options} heading={heading} />
      </View>
    </View>
  );
}

/** The card alone on a transparent background, for use as a sticker. */
export function StoryCard({ scale, groups, density, options, heading }: CardProps) {
  const height = cardHeight(groups, density, heading.handle !== '');
  return (
    <View collapsable={false} style={{ width: STORY.cardWidth * scale, height: height * scale }}>
      <Card s={(px) => px * scale} groups={groups} density={density} options={options} heading={heading} />
    </View>
  );
}
