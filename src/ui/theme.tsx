import { createContext, use, useEffect, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

export const PALETTES = {
  dark: {
    background: '#111015',
    panel: '#1C1A22',
    control: '#2A2833',
    border: '#FFFFFF12',
    danger: '#FF6B8B',
    text: '#F4F3F7',
    quiet: '#A9A6B5',
    accent: '#C2255C',
    accentSoft: '#3A1B28',
    alsoWorking: '#F2A3BF',
    body: '#5B5866',
    groups: [
      ['#EE7F35', '#FFFFFF'],
      ['#8A3FA6', '#FFFFFF'],
      ['#E4E2EA', '#1B1A20'],
    ],
  },
  light: {
    background: '#F0EFF4',
    panel: '#FFFFFF',
    control: '#EBE9F1',
    border: '#1B1A2014',
    danger: '#B4123F',
    text: '#1B1A20',
    quiet: '#6D6B78',
    accent: '#C2255C',
    accentSoft: '#F9E3EC',
    alsoWorking: '#F2A3BF',
    body: '#C9C7D1',
    groups: [
      ['#EE7F35', '#FFFFFF'],
      ['#8A3FA6', '#FFFFFF'],
      ['#1B1A20', '#FFFFFF'],
    ],
  },
} as const;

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
export const RADIUS = { panel: 22, button: 16, inner: 12 } as const;
