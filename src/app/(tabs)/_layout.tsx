import { NativeTabs } from 'expo-router/native-tabs';

import { PhoneExtras } from '@/components/phone-extras';
import { WorkoutAccessory } from '@/components/workout-accessory';
import { useNutritionReminders } from '@/state/nutrition';
import { useTrainingReminders } from '@/state/schedule';
import { useActiveSession } from '@/state/session';
import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  const active = useActiveSession();
  useTrainingReminders();
  useNutritionReminders();
  return (
    <>
      <PhoneExtras />
      <NativeTabs tintColor={colors.accentText}>
        {active ? (
          <NativeTabs.BottomAccessory>
            <WorkoutAccessory session={active} />
          </NativeTabs.BottomAccessory>
        ) : null}
        <NativeTabs.Trigger name="(today)" disableAutomaticContentInsets>
          <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="calendar" md="today" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="workouts" disableAutomaticContentInsets>
          <NativeTabs.Trigger.Label>Workouts</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="dumbbell.fill" md="fitness_center" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="history" disableAutomaticContentInsets>
          <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="insights" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="exercises" disableAutomaticContentInsets>
          <NativeTabs.Trigger.Label>Exercises</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="settings" disableAutomaticContentInsets>
          <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="gearshape.fill" md="settings" />
        </NativeTabs.Trigger>
      </NativeTabs>
    </>
  );
}
