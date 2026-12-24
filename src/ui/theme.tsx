import { createContext, use, useEffect, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

export const PALETTES = {
  dark: {
    background: '#0B0A0F',
    panel: '#17161D',
    control: '#25232D',
    raised: '#34313F',
    border: '#FFFFFF14',
    danger: '#FF7A95',
    text: '#F6F5F9',
    quiet: '#A5A2B2',
    accent: '#DB2F5B',
    accentText: '#FF7093',
    accentSoft: '#3B1624',
    alsoWorking: '#F2A3BF',
    body: '#3E3B49',
    // Data marks. Checked with a colour-blindness validator on `panel`.
    data: { effort: '#F0476B', time: '#8B6CF0', days: '#D98A1F', good: '#1FA98B' },
    groups: [
      ['#EE7F35', '#FFFFFF'],
      ['#8A3FA6', '#FFFFFF'],
      ['#E4E2EA', '#1B1A20'],
    ],
  },
  light: {
    background: '#F2F1F6',
    panel: '#FFFFFF',
    control: '#ECEAF2',
    raised: '#DDDAE6',
    border: '#1B1A2014',
    danger: '#B4123F',
    text: '#16151B',
    quiet: '#686574',
    accent: '#D12453',
    accentText: '#B81B47',
    accentSoft: '#FBE1E9',
    alsoWorking: '#F2A3BF',
    body: '#CFCCD8',
    data: { effort: '#D42F58', time: '#7450E0', days: '#C77A12', good: '#12866E' },
    groups: [
      ['#EE7F35', '#FFFFFF'],
      ['#8A3FA6', '#FFFFFF'],
      ['#1B1A20', '#FFFFFF'],
    ],
  },
} as const;

/** Cover gradients: from, to, glow. White text is readable on every one. */
export const COVERS = [
  ['#B8235A', '#3A1347', '#F59B4C'],
  ['#5B3AC4', '#1C1450', '#E27BD8'],
  ['#0F766E', '#0B2A40', '#8BE3A4'],
  ['#2C5BC7', '#141A4E', '#6BCBF2'],
  ['#B4501C', '#45152A', '#FFC95C'],
] as const;

export type Palette = (typeof PALETTES)['dark' | 'light'];
export type ThemePreference = 'dark' | 'light' | 'system';

const ThemeContext = createContext<{ colors: Palette; scheme: 'dark' | 'light' }>({
  colors: PALETTES.dark,
  scheme: 'dark',
});

export function ThemeProvider({ preference, children }: { preference: ThemePreference; children: ReactNode }) {
  const system = useColorScheme();
  const scheme = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;

  // Keeps native pieces (tab bar, sheets, keyboards) in step with the chosen theme.
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  return <ThemeContext value={{ colors: PALETTES[scheme], scheme }}>{children}</ThemeContext>;
}

export const useTheme = () => use(ThemeContext);

export const FONTS = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  display: 'BarlowCondensed_700Bold',
} as const;

export const TOUCH = 48;
export const RADIUS = { panel: 24, button: 16, inner: 12 } as const;
