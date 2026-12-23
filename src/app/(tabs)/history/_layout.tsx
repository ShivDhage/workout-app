import { Stack } from 'expo-router';

export default function SectionLayout() {
  return (
    <Stack
      screenOptions={{
        headerTransparent: false,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        title: '',
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
