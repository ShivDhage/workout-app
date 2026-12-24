// One strap at a time, shared by the workout, cardio and settings screens.
import { useEffect, useSyncExternalStore } from 'react';

import { getActiveSession, saveHeart } from '@/db/sessions';
import type { Db } from '@/db/types';
import { addReading, type Heart } from '@/domain/heart';
import { listenToStrap, strapsAvailable, type Strap } from '@/platform/heart-strap';

import { json, useSetSetting, useSettingText } from './data';
import { useStore } from './store';

const KEY = 'heart_strap';
const SAVE_MS = 20_000;
const RETRY_MS = 10_000;

type State = { status: 'off' | 'connecting' | 'on'; bpm: number | null; problem: string | null };
let state: State = { status: 'off', bpm: null, problem: null };
let stop: (() => void) | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;
/** Goes up when the wanted strap changes, so an old connection attempt gives up. */
let attempt = 0;
const listeners = new Set<() => void>();
const readers = new Set<(bpm: number) => void>();

// Read through a function, because the compiler treats a module variable inside a hook as fixed.
const peek = () => state;
function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function disconnect() {
  attempt++;
  clearTimeout(retry);
  stop?.();
  stop = null;
  set({ status: 'off', bpm: null, problem: null });
}

async function connect(id: string) {
  if (peek().status !== 'off') return;
  const mine = ++attempt;
  set({ status: 'connecting', problem: null });
  const again = () => {
    if (mine !== attempt) return;
    stop = null;
    set({ status: 'off', bpm: null });
    retry = setTimeout(() => mine === attempt && connect(id), RETRY_MS);
  };
  try {
    const off = await listenToStrap(
      id,
      (bpm) => {
        if (mine !== attempt) return;
        set({ status: 'on', bpm });
        readers.forEach((r) => r(bpm));
      },
      again,
    );
    if (mine !== attempt) return off();
    stop = off;
  } catch (error) {
    if (mine !== attempt) return;
    again();
    set({ problem: error instanceof Error ? error.message : 'Could not connect.' });
  }
}

export function useStrap() {
  const setSetting = useSetSetting();
  const strap = json<Strap | null>(useSettingText(KEY), null);
  const now = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    peek,
    peek,
  );
  return {
    ...now,
    available: strapsAvailable,
    strap,
    async choose(next: Strap) {
      disconnect();
      await setSetting(KEY, JSON.stringify(next));
      connect(next.id);
    },
    async forget() {
      disconnect();
      await setSetting(KEY, '');
    },
  };
}

/** Connects to the saved strap while the screen is open, and passes on each reading. */
export function useBeats(active: boolean, onBeat: (bpm: number) => void): number | null {
  const { strap, bpm, available } = useStrap();
  const id = strap?.id;
  useEffect(() => {
    if (!active || !id || !available) return;
    readers.add(onBeat);
    connect(id);
    return () => {
      readers.delete(onBeat);
      // The next screen may want it straight away.
      setTimeout(() => readers.size === 0 && disconnect(), 500);
    };
    // Callers pass a fixed function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, id, available]);
  return bpm;
}

let pending: Heart | null = null;
let savedAt = 0;
let loaded: string | null = null;

/** Adds the strap's readings to the workout that is running, saved every 20 seconds. */
export function useWorkoutPulse(sessionId: string | null): number | null {
  const { write } = useStore();
  return useBeats(!!sessionId, (bpm) => record(write, bpm));
}

type Write = (task: (db: Db) => Promise<void>, quiet?: boolean) => Promise<void>;
function record(write: Write, bpm: number) {
  if (Date.now() - savedAt < SAVE_MS && loaded) {
    pending = addReading(pending, bpm);
    return;
  }
  savedAt = Date.now();
  write(async (db) => {
    const session = await getActiveSession(db);
    if (!session) return;
    // After a restart the average carries on from what was stored.
    if (loaded !== session.id) pending = session.heart ?? null;
    loaded = session.id;
    pending = addReading(pending, bpm);
    await saveHeart(db, session.id, pending);
  }, true).catch(() => {});
}
