import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { formatClock } from '@/domain/dates';
import { timerAt, type TimerMode, type TimerPlan } from '@/domain/tools';
import { chime } from '@/platform/chime';
import { tap } from '@/platform/haptics';
import { useScreenAwake } from '@/platform/keep-awake';
import { useNow } from '@/state/session';
import { Button, Panel, Screen, Segmented, Stepper } from '@/ui/controls';
import { Ring } from '@/ui/ring';
import { Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const ABOUT: Record<TimerMode, string> = {
  stopwatch: 'Counts up until you stop it.',
  emom: 'Every minute on the minute: finish the work, rest until the next minute starts.',
  tabata: 'Short hard rounds with a shorter rest between them.',
  amrap: 'As many rounds as possible before the time runs out.',
};

export default function TimerScreen() {
  useScreenAwake();
  const { colors } = useTheme();
  const [mode, setMode] = useState<TimerMode>('tabata');
  const [tabata, setTabata] = useState<TimerPlan>({ work: 20, rest: 10, rounds: 8 });
  const [emom, setEmom] = useState<TimerPlan>({ work: 60, rest: 0, rounds: 10 });
  const [minutes, setMinutes] = useState(12);
  const [rounds, setRounds] = useState(0);
  // Instants, not counters, so a locked phone does not lose time.
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [banked, setBanked] = useState(0);
  const now = useNow(startedAt != null);
  const elapsed = (banked + (startedAt != null ? Math.max(0, now - startedAt) : 0)) / 1000;
  const plan = mode === 'tabata' ? tabata : mode === 'emom' ? emom : { work: minutes * 60, rest: 0, rounds: 1 };
  const state = mode === 'stopwatch' ? null : timerAt(plan, elapsed);
  const running = startedAt != null;
  const fresh = !running && banked === 0;
  const done = state?.phase === 'done';

  const beat = state && !fresh ? `${state.phase}${state.round}` : '';
  const last = useRef('');
  useEffect(() => {
    if (beat && beat !== last.current && (running || done)) {
      chime(state!.phase === 'work' ? 'go' : state!.phase === 'rest' ? 'rest' : 'done');
      tap();
    }
    last.current = beat;
    // Only a new phase or round should sound.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);

  const reset = () => {
    setStartedAt(null);
    setBanked(0);
    setRounds(0);
  };
  const toggle = () => {
    if (running) {
      setBanked(banked + Math.max(0, Date.now() - startedAt));
      setStartedAt(null);
    } else setStartedAt(Date.now());
  };
  const phase = state?.phase === 'rest' ? plan.rest : plan.work;
  const colour = done ? colors.data.good : state?.phase === 'rest' ? colors.data.time : colors.data.effort;
  const set = mode === 'tabata' ? setTabata : setEmom;

  return (
    <Screen>
      <Segmented
        hideLabel
        label="Timer"
        options={['tabata', 'emom', 'amrap', 'stopwatch'] as const}
        names={{ emom: 'EMOM', amrap: 'AMRAP', stopwatch: 'Watch' }}
        value={mode}
        onChange={(m) => {
          reset();
          setMode(m);
        }}
      />
      <Panel style={{ alignItems: 'center', paddingVertical: 28, gap: 16 }}>
        <Ring part={state ? (done ? 1 : state.left / phase) : running ? 1 : 0} size={260} width={18} colour={colour}>
          <Text variant="hero" accessibilityLiveRegion="none">
            {formatClock(state ? Math.ceil(state.left) : elapsed)}
          </Text>
          <Text variant="eyebrow" quiet>
            {done
              ? 'Done'
              : !state
                ? 'Stopwatch'
                : mode === 'amrap'
                  ? 'Time left'
                  : `${state.phase === 'rest' ? 'Rest' : 'Work'} · ${state.round} of ${plan.rounds}`}
          </Text>
        </Ring>
        {mode === 'amrap' && !fresh && (
          <Button label={`Rounds: ${rounds}. Tap to add one`} onPress={() => setRounds(rounds + 1)} />
        )}
        <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
          {!fresh && <Button grow label="Reset" onPress={reset} />}
          {!done && (
            <Button
              grow
              kind="primary"
              icon={running ? undefined : 'play'}
              label={running ? 'Pause' : fresh ? 'Start' : 'Resume'}
              onPress={toggle}
            />
          )}
        </View>
      </Panel>
      {fresh && mode !== 'stopwatch' && (
        <Panel>
          <Text quiet>{ABOUT[mode]}</Text>
          {mode === 'amrap' ? (
            <Row label="Minutes">
              <Stepper label="minutes" value={minutes} min={1} max={60} onChange={setMinutes} />
            </Row>
          ) : (
            <>
              <Row label="Work">
                <Stepper
                  label="work seconds"
                  value={plan.work}
                  display={formatClock(plan.work)}
                  step={5}
                  min={5}
                  max={600}
                  onChange={(work) => set({ ...plan, work })}
                />
              </Row>
              {mode === 'tabata' && (
                <Row label="Rest">
                  <Stepper
                    label="rest seconds"
                    value={plan.rest}
                    display={formatClock(plan.rest)}
                    step={5}
                    min={0}
                    max={600}
                    onChange={(rest) => set({ ...plan, rest })}
                  />
                </Row>
              )}
              <Row label="Rounds">
                <Stepper
                  label="rounds"
                  value={plan.rounds}
                  min={1}
                  max={60}
                  onChange={(n) => set({ ...plan, rounds: n })}
                />
              </Row>
            </>
          )}
        </Panel>
      )}
      {fresh && mode === 'stopwatch' && <Text quiet>{ABOUT.stopwatch}</Text>}
    </Screen>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text variant="name" style={{ flex: 1 }}>
        {label}
      </Text>
      {children}
    </View>
  );
}
