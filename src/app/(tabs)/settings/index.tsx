import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { formatDuration } from '@/domain/summary';
import { useSetSetting, useSettings } from '@/state/data';
import { Header, ListGroup, ListRow, Panel, Screen, Segmented, Stepper } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function SettingsScreen() {
  const router = useRouter();
  const settings = useSettings();
  const setSetting = useSetSetting();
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
      <ListGroup>
        <ListRow icon="calendar" title="Weekly schedule" onPress={() => router.push('/schedule')} />
        <ListRow icon="box" title="Backup and export" onPress={() => router.push('/settings/backup')} />
        <ListRow icon="info" title="About" onPress={() => router.push('/settings/about')} />
      </ListGroup>
    </Screen>
  );
}
