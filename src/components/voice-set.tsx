import { useRef, useState } from 'react';

import type { SessionSet } from '@/domain/session';
import type { WeightUnit } from '@/domain/types';
import { parseSpokenSet } from '@/domain/voice';
import { listen } from '@/platform/voice';
import { Button } from '@/ui/controls';
import { useToast } from '@/ui/overlays';

/** Fills in the set being logged from speech. It is not ticked, so a misheard number can be fixed first. */
export function VoiceSet({
  set,
  unit,
  onPatch,
}: {
  set: SessionSet;
  unit: WeightUnit;
  onPatch: (change: (s: SessionSet) => SessionSet) => void;
}) {
  const toast = useToast();
  const [heard, setHeard] = useState<string | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const start = () => {
    let text = '';
    setHeard('');
    stop.current = listen({
      onText: (t) => {
        text = t;
        setHeard(t);
      },
      onEnd: (problem) => {
        setHeard(null);
        if (problem) return toast({ message: problem });
        const said = parseSpokenSet(text);
        if (!said) return toast({ message: text ? `Heard “${text}”. Try “135 for 8”.` : 'Nothing heard.' });
        const before = set;
        onPatch((s) => ({
          ...s,
          weight: said.weight ?? s.weight,
          unit: said.weight != null ? (said.unit ?? s.unit ?? unit) : s.unit,
          reps: said.reps ?? s.reps,
          seconds: said.seconds ?? s.seconds,
          rpe: said.rpe ?? s.rpe,
        }));
        toast({ message: `Heard “${text}”`, undo: () => onPatch(() => before) });
      },
    });
  };
  return (
    <Button
      raised
      icon="mic"
      label={heard == null ? 'Say it' : heard || 'Listening…'}
      onPress={heard == null ? start : () => stop.current?.()}
    />
  );
}
