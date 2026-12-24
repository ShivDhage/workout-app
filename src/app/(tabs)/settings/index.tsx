import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { formatDuration } from '@/domain/summary';
import { useSetSetting, useSetWeeklyGoal, useSettings } from '@/state/data';
import { Header, ListGroup, ListRow, Panel, Screen, SectionTitle, Segmented, Stepper, SwitchRow } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function SettingsScreen() {
  const router = useRouter();
  const settings = useSettings();
  const setSetting = useSetSetting();
  const setGoal = useSetWeeklyGoal();
  if (!settings) return null;
  return (
    <Screen tab>
      <Header title="Settings" />
      <Panel>
        <Segmented
          label="Theme"
          options={['dark', 'light', 'system'] as const}
          value={settings.theme}
          onChange={(v) => setSetting('theme', v)}
        />
        <Segmented
          label="Weight unit"
          options={['lb', 'kg'] as const}
          names={{ lb: 'lb', kg: 'kg' }}
          value={settings.unit}
          onChange={(v) => setSetting('unit', v)}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text variant="name" style={{ flex: 1 }}>
            Default rest
          </Text>
          <Stepper
            label="rest seconds"
            value={settings.restSeconds}
            display={formatDuration(settings.restSeconds)}
            step={15}
            min={0}
            max={600}
            onChange={(v) => setSetting('rest_seconds', String(v))}
          />
        </View>
      </Panel>
      <SectionTitle title="Logging" />
      <Panel>
        <Segmented
          label="Ask how hard each set was"
          options={['off', 'rpe', 'rir'] as const}
          names={{ rpe: 'RPE', rir: 'In reserve' }}
          value={settings.effort}
          onChange={(v) => setSetting('effort', v)}
        />
        <SwitchRow
          label="Timer sound"
          detail="Lowers your music for a moment. Also heard in silent mode while the app is open."
          value={settings.timerSound}
          onChange={(on) => setSetting('timer_sound', on ? '1' : '0')}
        />
        <SwitchRow
          label="Weight suggestions"
          detail="Says when to add weight, and why"
          value={settings.suggestions}
          onChange={(on) => setSetting('suggestions', on ? '1' : '0')}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text variant="name" style={{ flex: 1 }}>
            Weekly goal
          </Text>
          <Stepper
            label="training days a week"
            value={settings.weeklyGoal ?? 0}
            display={settings.weeklyGoal ? `${settings.weeklyGoal} days` : 'Plan'}
            min={0}
            max={7}
            onChange={(v) => setGoal(v || null)}
          />
        </View>
      </Panel>
      <SectionTitle title="Training" />
      <ListGroup>
        <ListRow icon="layers" title="Programs" onPress={() => router.push('/coach/programs')} />
        <ListRow
          icon="dumbbell"
          title="Where you train"
          value={settings.gym?.name}
          onPress={() => router.push('/coach/gyms')}
        />
      </ListGroup>
      <SectionTitle title="Your phone" />
      <ListGroup>
        <ListRow
          icon="heart"
          title="Apple Health"
          detail="Weight, sleep, pulse and workouts"
          onPress={() => router.push('/settings/health')}
        />
        <ListRow icon="bolt" title="Heart-rate strap" onPress={() => router.push('/heart')} />
        <ListRow
          icon="star"
          title="Shortcuts and widgets"
          detail="Siri, Action button, lock screen"
          onPress={() => router.push('/settings/shortcuts')}
        />
      </ListGroup>
      <SectionTitle title="Tools" />
      <ListGroup>
        <ListRow icon="clock" title="Interval timer" onPress={() => router.push('/tools/timer')} />
        <ListRow icon="plate" title="Plate calculator" onPress={() => router.push('/tools/plates')} />
      </ListGroup>
      <SectionTitle title="App" />
      <ListGroup>
        <ListRow icon="calendar" title="Weekly schedule" onPress={() => router.push('/schedule')} />
        <ListRow
          icon="download"
          title="Import history"
          detail="From Strong, Hevy or Jefit"
          onPress={() => router.push('/import-history')}
        />
        <ListRow icon="box" title="Backup and export" onPress={() => router.push('/settings/backup')} />
        <ListRow icon="info" title="About" onPress={() => router.push('/settings/about')} />
      </ListGroup>
    </Screen>
  );
}
