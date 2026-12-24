import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { RouteMap } from '@/components/route-map';
import {
  ACTIVITY_NAMES,
  distanceUnit,
  formatPace,
  fromMetres,
  routeClimb,
  routeMetres,
  formatClimb,
} from '@/domain/activity';
import { formatClock } from '@/domain/dates';
import { confirm } from '@/platform/confirm';
import { useScreenAwake } from '@/platform/keep-awake';
import { liveSeconds, onPulse, useLiveActivity } from '@/state/activity';
import { useSettings } from '@/state/data';
import { useBeats } from '@/state/heart';
import { useNow } from '@/state/session';
import { Button, Panel, Screen, Stats } from '@/ui/controls';
import { Text } from '@/ui/text';

export default function LiveActivityScreen() {
  const router = useRouter();
  const settings = useSettings();
  const live = useLiveActivity();
  const [message, setMessage] = useState('');
  const [leaving, setLeaving] = useState(false);
  const now = useNow(live.current?.resumedAt != null);
  const pulse = useBeats(live.current != null, onPulse);
  useScreenAwake();
  if (!settings) return null;
  const a = live.current;
  if (!a) return leaving ? null : <Redirect href="/cardio" />;
  const unit = distanceUnit(settings.unit);
  const seconds = liveSeconds(a, Math.max(now, a.resumedAt ?? 0));
  const metres = routeMetres(a.route);
  const climb = routeClimb(a.route);
  const paused = a.resumedAt == null;
  return (
    <Screen>
      <Panel style={{ alignItems: 'center', gap: 4, paddingVertical: 24 }}>
        <Text variant="eyebrow">{paused ? 'Paused' : ACTIVITY_NAMES[a.kind]}</Text>
        <Text variant="title" style={{ fontSize: 72, lineHeight: 80 }}>
          {fromMetres(metres, unit).toFixed(2)}
        </Text>
        <Text quiet>{unit === 'mi' ? 'miles' : 'kilometres'}</Text>
      </Panel>
      <Stats
        items={[
          { label: 'time', value: formatClock(seconds) },
          { label: a.kind === 'ride' ? 'speed' : 'pace', value: formatPace(a.kind, seconds, metres, unit) ?? '–' },
          { label: 'climb', value: climb == null ? '–' : formatClimb(climb, unit) },
          ...(pulse ? [{ label: 'bpm', value: String(pulse) }] : []),
        ]}
      />
      <RouteMap route={a.route} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {paused ? (
          <Button grow icon="play" label="Resume" onPress={async () => setMessage((await live.resume()) ?? '')} />
        ) : (
          <Button grow label="Pause" onPress={live.pause} />
        )}
        <Button
          grow
          kind="primary"
          icon="check"
          label="Finish"
          onPress={async () => {
            setLeaving(true);
            const id = await live.finish();
            if (id) router.replace(`/cardio/${id}`);
          }}
        />
      </View>
      {!!message && <Text>{message}</Text>}
      {!a.background && !paused && (
        <Text variant="small" quiet>
          Keep the app open: this version only records while it is on screen.
        </Text>
      )}
      <Button
        kind="plain"
        label="Discard"
        onPress={() =>
          confirm('Discard this?', 'The route and time are not saved.', 'Discard', async () => {
            setLeaving(true);
            await live.discard();
            router.back();
          })
        }
      />
    </Screen>
  );
}
