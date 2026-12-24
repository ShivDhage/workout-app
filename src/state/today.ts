// The date, for anything drawn on screen. The app can stay open past midnight, and a screen does not redraw by itself.
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { addDays, localDate, type DateKey } from '@/domain/dates';

const listeners = new Set<() => void>();
let day: DateKey = localDate();
let timer: ReturnType<typeof setTimeout> | undefined;
let sub: { remove: () => void } | undefined;

function check() {
  const now = localDate();
  if (now !== day) {
    day = now;
    listeners.forEach((l) => l());
  }
  clearTimeout(timer);
  // Local midnight, which is not always 24 hours after the last one.
  const next = new Date(`${addDays(now, 1)}T00:00:00`).getTime() - Date.now();
  if (listeners.size) timer = setTimeout(check, Math.max(1000, next + 500));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    check();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearTimeout(timer);
      sub?.remove();
    }
  };
}

const read = () => (listeners.size ? day : (day = localDate()));

/** Today's date, which moves on at midnight and when the app is opened again. Never call localDate() in a render. */
export const useToday = (): DateKey => useSyncExternalStore(subscribe, read, read);
