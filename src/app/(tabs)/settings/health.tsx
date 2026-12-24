import { useState } from 'react';

import { useHealth, useHealthCount } from '@/state/health';
import { Button, Header, Panel, Screen } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function HealthScreen() {
  const { available, connected, connect, disconnect } = useHealth();
  const count = useHealthCount();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <Header title="Apple Health" />
      <Panel>
        <Text variant="name">What it reads</Text>
        <Text quiet>Your weight, last night’s sleep, resting heart rate, and your pulse during workouts.</Text>
        <Text variant="name">What it saves</Text>
        <Text quiet>Finished workouts, cardio, and the weight you log here.</Text>
      </Panel>
      {!available ? (
        <Text quiet>Apple Health works in the installed iPhone app, not in Expo Go.</Text>
      ) : connected ? (
        <>
          <Text>
            Connected.{' '}
            {count ? `${count} weight ${count === 1 ? 'reading has' : 'readings have'} come in.` : 'No weights yet.'}
          </Text>
          <Text variant="small" quiet>
            Choose what is shared in the Health app, under your picture, then Apps.
          </Text>
          <Button label="Stop using Apple Health" onPress={disconnect} />
        </>
      ) : (
        <Button
          kind="primary"
          icon="heart"
          label="Connect Apple Health"
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            setProblem((await connect()) ?? '');
            setBusy(false);
          }}
        />
      )}
      {!!problem && <Text>{problem}</Text>}
    </Screen>
  );
}
