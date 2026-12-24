// One weight at a time: the package root brings every weight into the app.
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationTheme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CrashScreen } from '@/components/crash-screen';
import library from '@/data/library.json';
import { migrate } from '@/db/migrations';
import { seedLibrary, type Library } from '@/db/seed';
import type { Db } from '@/db/types';
import { useSettings } from '@/state/data';
import { DATABASE, StoreProvider } from '@/state/store';
import { flushDrafts } from '@/ui/drafts';
import { Overlays } from '@/ui/overlays';
import { ThemeProvider, useTheme } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

/** Also catches a database that cannot be opened or updated: SQLiteProvider throws that while rendering. */
export const ErrorBoundary = CrashScreen;

// Links from the widget and shortcuts open on top of the tabs, so there is a way back.
export const unstable_settings = { anchor: '(tabs)' };

async function prepare(database: SQLiteDatabase) {
  const db = database as unknown as Db;
  await migrate(db);
  await seedLibrary(db, library as Library);
}

function Themed({ children }: { children: ReactNode }) {
  const settings = useSettings();
  if (!settings) return null;
  return <ThemeProvider preference={settings.theme}>{children}</ThemeProvider>;
}

function Screens() {
  const { colors, scheme } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <NavigationTheme
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.accent,
          background: colors.background,
          card: colors.background,
          text: colors.text,
        },
      }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Overlays>
        <Stack
          screenOptions={{
            headerTransparent: false,
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="edit-workout/[id]" options={{ presentation: 'modal', title: 'Edit workout' }} />
          <Stack.Screen name="edit-sets/[workoutId]" options={{ presentation: 'modal', title: 'Sets and reps' }} />
          <Stack.Screen name="import" options={{ presentation: 'modal', title: 'Import from text' }} />
          <Stack.Screen name="session" options={{ presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="start" options={{ headerShown: false, animation: 'none' }} />
          <Stack.Screen name="heart" options={{ title: 'Heart-rate strap' }} />
          <Stack.Screen name="summary/[id]" options={{ presentation: 'modal', title: 'Summary' }} />
          <Stack.Screen name="add-past" options={{ presentation: 'modal', title: 'Add a past workout' }} />
          <Stack.Screen name="history/[id]" options={{ title: '' }} />
          <Stack.Screen name="progress/[id]" options={{ title: '' }} />
          <Stack.Screen name="muscles" options={{ title: 'Muscles and targets' }} />
          <Stack.Screen name="body/index" options={{ title: 'Body' }} />
          <Stack.Screen name="photos/index" options={{ title: 'Progress photos' }} />
          <Stack.Screen name="photos/camera" options={{ presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="awards" options={{ title: 'Streak and awards' }} />
          <Stack.Screen name="recap" options={{ presentation: 'modal', title: 'Recap' }} />
          <Stack.Screen name="coach/setup" options={{ title: 'Your training' }} />
          <Stack.Screen name="coach/programs" options={{ title: 'Programs' }} />
          <Stack.Screen name="coach/quick" options={{ title: 'Quick start' }} />
          <Stack.Screen name="coach/readiness" options={{ presentation: 'modal', title: 'Check in' }} />
          <Stack.Screen name="coach/mobility" options={{ presentation: 'modal', title: 'Warm up and cool down' }} />
          <Stack.Screen name="coach/gyms" options={{ title: 'Where you train' }} />
          <Stack.Screen name="qr/[id]" options={{ presentation: 'modal', title: 'Workout code' }} />
          <Stack.Screen name="qr/scan" options={{ presentation: 'modal', title: 'Scan a code' }} />
          <Stack.Screen name="coach/request" options={{ title: 'Describe a workout' }} />
          <Stack.Screen name="food/index" options={{ title: 'Food and water' }} />
          <Stack.Screen name="food/add" options={{ title: 'Add food' }} />
          <Stack.Screen name="food/scan" options={{ title: 'Scan a barcode' }} />
          <Stack.Screen name="food/custom" options={{ title: 'Your food' }} />
          <Stack.Screen name="food/plan" options={{ title: 'Targets and reminders' }} />
          <Stack.Screen name="cardio/index" options={{ title: 'Cardio' }} />
          <Stack.Screen name="cardio/live" options={{ title: 'Recording' }} />
          <Stack.Screen name="cardio/log" options={{ title: 'Log cardio' }} />
          <Stack.Screen name="cardio/[id]" options={{ title: '' }} />
          <Stack.Screen name="import-history" options={{ presentation: 'modal', title: 'Import history' }} />
          <Stack.Screen name="tools/timer" options={{ presentation: 'modal', title: 'Timer' }} />
          <Stack.Screen name="tools/plates" options={{ presentation: 'modal', title: 'Plate calculator' }} />
          <Stack.Screen name="tools/arrange" options={{ presentation: 'modal', title: 'Reorder' }} />
          <Stack.Screen name="schedule" options={{ presentation: 'modal', title: 'Weekly schedule' }} />
          <Stack.Screen name="story" options={{ presentation: 'modal', title: 'Share' }} />
          <Stack.Screen name="pick-exercise" options={{ presentation: 'modal', title: 'Add exercise' }} />
          <Stack.Screen name="edit-exercise/[id]" options={{ presentation: 'modal', title: 'Edit exercise' }} />
        </Stack>
      </Overlays>
    </NavigationTheme>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    BarlowCondensed_700Bold,
  });
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state !== 'active' && flushDrafts());
    return () => sub.remove();
  }, []);
  // Without its fonts the app is plainer, but it works.
  if (!fontsLoaded && !fontError) return null;
  return (
    <GestureHandlerRootView
      style={{ flex: 1 }}
      // Sees every touch before the button under it does, and never takes it.
      onStartShouldSetResponderCapture={() => {
        flushDrafts();
        return false;
      }}>
      <SafeAreaProvider>
        <SQLiteProvider databaseName={DATABASE} onInit={prepare}>
          <StoreProvider>
            <Themed>
              <Screens />
              <HideSplash />
            </Themed>
          </StoreProvider>
        </SQLiteProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function HideSplash() {
  SplashScreen.hide();
  return null;
}
