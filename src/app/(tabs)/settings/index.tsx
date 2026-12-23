import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDuration } from '@/domain/summary';
import { useSetSetting, useSettings } from '@/state/data';
import { Button, Choice, Panel, Screen, Stepper } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const setSetting = useSetSetting();
  if (!settings) return null;
  return (
    <Screen contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 90 }}>
      <Text variant="title" accessibilityRole="header">
        Settings
      </Text>
      <Panel>
        <Choice
          label="Theme"
          options={['dark', 'light', 'system'] as const}
          value={settings.theme}
          onChange={(v) => v && setSetting('theme', v)}
        />
        <Choice
          label="Weight unit"
          options={['lb', 'kg'] as const}
          names={{ lb: 'lb', kg: 'kg' }}
          value={settings.unit}
          onChange={(v) => v && setSetting('unit', v)}
        />
        <Text variant="label" quiet>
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
      </Panel>
      <Button label="Backup and export" onPress={() => router.push('/settings/backup')} />
      <Button label="About" onPress={() => router.push('/settings/about')} />
    </Screen>
  );
}
