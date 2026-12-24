// The browser preview gets a bottom tab bar, like the phone, instead of the native tabs' floating web fallback.
import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { PhoneExtras } from '@/components/phone-extras';
import { WorkoutAccessory } from '@/components/workout-accessory';
import { useNutritionReminders } from '@/state/nutrition';
import { useTrainingReminders } from '@/state/schedule';
import { useActiveSession } from '@/state/session';
import { Icon, type IconName } from '@/ui/icon';
import { useTheme } from '@/ui/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: '(today)', title: 'Today', icon: 'calendar' },
  { name: 'workouts', title: 'Workouts', icon: 'dumbbell' },
  { name: 'history', title: 'Progress', icon: 'chart' },
  { name: 'exercises', title: 'Exercises', icon: 'search' },
  { name: 'settings', title: 'Settings', icon: 'sliders' },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  const active = useActiveSession();
  useTrainingReminders();
  useNutritionReminders();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <PhoneExtras />
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.accentText,
            tabBarInactiveTintColor: colors.quiet,
            tabBarStyle: { backgroundColor: colors.panel, borderTopColor: colors.border, height: 62 },
          }}>
          {TABS.map((tab) => (
            <Tabs.Screen
              key={tab.name}
              name={tab.name}
              options={{
                title: tab.title,
                tabBarIcon: ({ color }) => <Icon name={tab.icon} color={String(color)} />,
              }}
            />
          ))}
        </Tabs>
      </View>
      {active ? (
        <View style={{ backgroundColor: colors.control }}>
          <WorkoutAccessory session={active} />
        </View>
      ) : null}
    </View>
  );
}
