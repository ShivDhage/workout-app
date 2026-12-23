import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';

/** Keeps the screen on while mounted. A browser may refuse the lock, and that must not break the workout. */
export function useScreenAwake() {
  useEffect(() => {
    const active = activateKeepAwakeAsync('workout').then(
      () => true,
      () => false,
    );
    return () => {
      active.then((on) => (on ? deactivateKeepAwake('workout') : undefined)).catch(() => {});
    };
  }, []);
}
