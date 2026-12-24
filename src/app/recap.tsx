import { useRef, useState, type ComponentRef } from 'react';
import { PixelRatio, useWindowDimensions, View } from 'react-native';

import { RECAP, RecapCard } from '@/components/recap-card';
import { monthName } from '@/domain/dates';
import { recapOf } from '@/domain/recap';
import { capture, saveImages, shareImage } from '@/platform/story-export';
import { useExercises, useSettings } from '@/state/data';
import { useSessions } from '@/state/session';
import { useToday } from '@/state/today';
import { Button, Empty, IconButton, Screen, Segmented } from '@/ui/controls';
import { Text } from '@/ui/text';

/** A picture that sums up a month or a year of training. */
export default function RecapScreen() {
  const sessions = useSessions();
  const settings = useSettings();
  const exercises = useExercises();
  const { width } = useWindowDimensions();
  const shot = useRef<ComponentRef<typeof View>>(null);
  const today = useToday();
  const [span, setSpan] = useState<'month' | 'year'>('month');
  const [back, setBack] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!sessions || !settings || !exercises) return null;

  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const at = new Date(Date.UTC(year, month - 1 - back, 1)).toISOString();
  const period = span === 'year' ? String(year - back) : at.slice(0, 7);
  const title = span === 'year' ? period : monthName(Number(period.slice(5)));
  const recap = recapOf(sessions, exercises, period, title, settings.unit);
  const cover = span === 'year' ? 0 : Number(period.slice(5));
  const preview = Math.min(width - 32, 380);

  const run = async (task: (uri: string) => Promise<void>, done: string) => {
    setBusy(true);
    setMessage('');
    try {
      await task(await capture(shot, RECAP.width, RECAP.height));
      setMessage(done);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      {recap && (
        <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: -5000, top: 0 }}>
          <View ref={shot} collapsable={false}>
            <RecapCard recap={recap} scale={1 / PixelRatio.get()} cover={cover} />
          </View>
        </View>
      )}
      <Screen>
        <Segmented
          hideLabel
          label="Period"
          options={['month', 'year'] as const}
          value={span}
          onChange={(v) => {
            setSpan(v);
            setBack(0);
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton icon="left" label="Earlier" onPress={() => setBack(back + 1)} />
          <Text variant="name" style={{ flex: 1, textAlign: 'center' }}>
            {span === 'year' ? title : `${title} ${period.slice(0, 4)}`}
          </Text>
          <IconButton icon="right" label="Later" disabled={back === 0} onPress={() => setBack(back - 1)} />
        </View>
        {recap ? (
          <>
            <View style={{ alignSelf: 'center', borderRadius: 24, overflow: 'hidden' }}>
              <RecapCard recap={recap} scale={preview / RECAP.width} cover={cover} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                grow
                kind="primary"
                icon="share"
                label="Share"
                disabled={busy}
                onPress={() => run(shareImage, '')}
              />
              <Button
                icon="download"
                label="Save image"
                disabled={busy}
                onPress={() => run((uri) => saveImages([uri]), 'Saved to Photos.')}
              />
            </View>
          </>
        ) : (
          <Empty icon="calendar" title="No workouts" text="Nothing was logged in this period." />
        )}
        {message !== '' && <Text accessibilityLiveRegion="polite">{message}</Text>}
      </Screen>
    </View>
  );
}
