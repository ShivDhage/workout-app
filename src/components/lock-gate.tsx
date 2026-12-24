import { useEffect, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';

import { unlock } from '@/platform/lock';
import { Button, Empty, Screen } from '@/ui/controls';
import { useTheme } from '@/ui/theme';

/** Asks for Face ID before showing what is inside, covers it in the app switcher, and locks again on leaving. */
export function LockGate({ reason, children }: { reason: string; children: ReactNode }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [covered, setCovered] = useState(false);
  const ask = () => unlock(reason).then(setOpen);
  useEffect(() => {
    unlock(reason).then(setOpen);
    const watch = AppState.addEventListener('change', (state) => {
      setCovered(state !== 'active');
      if (state === 'background') setOpen(false);
    });
    return () => watch.remove();
  }, [reason]);
  if (!open)
    return (
      <Screen>
        <Empty icon="lock" title="Locked" text="Unlock with Face ID or your passcode.">
          <Button kind="primary" label="Unlock" onPress={ask} />
        </Empty>
      </Screen>
    );
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {children}
      {covered && <View style={{ position: 'absolute', inset: 0, backgroundColor: colors.background }} />}
    </View>
  );
}
