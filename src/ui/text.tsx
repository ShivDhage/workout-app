import { Text as RNText, type TextProps } from 'react-native';

import { FONTS, useTheme } from './theme';

const VARIANTS = {
  title: { fontFamily: FONTS.display, fontSize: 40, lineHeight: 44 },
  display: { fontFamily: FONTS.display, fontSize: 46, lineHeight: 48 },
  eyebrow: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 16, letterSpacing: 1.2, textTransform: 'uppercase' },
  heading: { fontFamily: FONTS.display, fontSize: 26, lineHeight: 30 },
  hero: { fontFamily: FONTS.display, fontSize: 64, lineHeight: 66 },
  number: { fontFamily: FONTS.display, fontSize: 24, lineHeight: 28 },
  name: { fontFamily: FONTS.semibold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 19 },
} as const;

export type Variant = keyof typeof VARIANTS;

export function Text({
  variant = 'body',
  quiet,
  color,
  style,
  ...props
}: TextProps & { variant?: Variant; quiet?: boolean; color?: string }) {
  const { colors } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={1.3}
      {...props}
      style={[VARIANTS[variant], { color: color ?? (quiet ? colors.quiet : colors.text) }, style]}
    />
  );
}
