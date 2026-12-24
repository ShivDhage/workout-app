import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Demo } from '@/components/demo';
import { Thumb } from '@/components/thumb';
import { mobilityFor } from '@/domain/mobility';
import type { Muscle } from '@/domain/types';
import { chime } from '@/platform/chime';
import { buzz } from '@/platform/haptics';
import { useScreenAwake } from '@/platform/keep-awake';
import { useSettings } from '@/state/data';
import { useTemplateExercises } from '@/state/program';
import { useNow } from '@/state/session';
import { Button, ListGroup, ListRow, Panel, Screen, Segmented } from '@/ui/controls';
import { Ring } from '@/ui/ring';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

/** A short guided routine for the muscles in `muscles`, one move at a time. */
export default function MobilityScreen() {
  useScreenAwake();
  const params = useLocalSearchParams<{ kind?: 'warmup' | 'cooldown'; muscles?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const settings = useSettings();
  const find = useTemplateExercises();
  const [kind, setKind] = useState(params.kind ?? 'warmup');
  const [step, setStep] = useState<number | null>(null);
  const [endsAt, setEndsAt] = useState(0);
  const now = useNow(step != null);
  const moves = mobilityFor((params.muscles ?? '').split(',').filter(Boolean) as Muscle[], kind);
  const seconds = kind === 'warmup' ? 40 : 30;
  const left = step == null ? seconds : Math.max(0, Math.ceil((endsAt - now) / 1000));
  const finished = step != null && step >= moves.length;
  const over = step != null && !finished && now >= endsAt;

  const go = (next: number) => {
    setStep(next);
    setEndsAt(Date.now() + seconds * 1000);
  };
  const sounded = useRef(-1);
  useEffect(() => {
    if (!over || step == null || sounded.current === step) return;
    sounded.current = step;
    buzz();
    if (settings?.timerSound) chime(step === moves.length - 1 ? 'done' : 'go');
    setStep(step + 1);
    setEndsAt(Date.now() + seconds * 1000);
  }, [over, step, moves.length, seconds, settings?.timerSound]);

  if (!find || !settings) return null;
  const move = step != null && !finished ? find(moves[step]) : null;
  if (move)
    return (
      <Screen>
        <Panel style={{ alignItems: 'center', gap: 16 }}>
          <Text variant="small" quiet>
            {step! + 1} of {moves.length}
          </Text>
          <Text variant="title" style={{ textAlign: 'center' }} accessibilityRole="header">
            {move.name}
          </Text>
          <Ring part={left / seconds} size={190} width={14} colour={colors.data.good}>
            <Text variant="hero">{left}</Text>
          </Ring>
          {step! + 1 < moves.length && <Text quiet>Next: {find(moves[step! + 1]).name}</Text>}
        </Panel>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button grow label="Stop" onPress={() => setStep(null)} />
          <Button grow kind="primary" icon="skip" label="Next" onPress={() => go(step! + 1)} />
        </View>
        <Demo key={move.id} exercise={move} />
        <Panel>
          <Text>{move.instructions}</Text>
        </Panel>
      </Screen>
    );
  return (
    <Screen>
      <Segmented
        hideLabel
        label="Kind"
        options={['warmup', 'cooldown'] as const}
        names={{ warmup: 'Warm-up', cooldown: 'Cool-down' }}
        value={kind}
        onChange={(k) => {
          setKind(k);
          setStep(null);
        }}
      />
      <Text quiet>
        {finished
          ? 'Done. Nice work.'
          : kind === 'warmup'
            ? `${moves.length} moves of ${seconds} seconds for the muscles you are about to train. Keep moving, do not hold.`
            : `${moves.length} stretches of ${seconds} seconds for what you just trained. Ease in and breathe slowly.`}
      </Text>
      <Button
        kind="primary"
        icon="play"
        label={finished ? 'Start again' : 'Start'}
        onPress={() => {
          sounded.current = -1;
          go(0);
        }}
      />
      {finished && <Button label="Close" onPress={() => router.back()} />}
      <ListGroup>
        {moves.map((key) => {
          const e = find(key);
          return (
            <ListRow
              key={key}
              leading={<Thumb exercise={e} />}
              title={e.name}
              detail={`${seconds} seconds`}
              onPress={() => router.push(`/exercises/${e.id}`)}
            />
          );
        })}
      </ListGroup>
    </Screen>
  );
}
