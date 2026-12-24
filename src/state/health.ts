import { useEffect } from 'react';
import { AppState } from 'react-native';

import { listEntries, saveEntry } from '@/db/diary';
import { knownMetrics } from '@/db/health';
import { listSessions, saveHeart } from '@/db/sessions';
import { readSettings } from '@/db/settings';
import type { Db } from '@/db/types';
import { addDays, localDate } from '@/domain/dates';
import type { Activity, BodyMetric } from '@/domain/diary';
import { hoursAsleep, summariseHeart } from '@/domain/heart';
import type { Session } from '@/domain/session';
import { health } from '@/platform/health';

import { useSetSetting, useSettingText } from './data';
import { useQuery, useStore } from './store';

/** Set to '1' once the owner has connected Apple Health. */
const KEY = 'health';
const YEAR = 365;
const DAY_MS = 86_400_000;
const PAUSE_MS = 5 * 60_000;

const on = async (db: Db) => health.available && (await readSettings(db))[KEY] === '1';

/** A failed copy to Apple Health never gets in the way of saving here. */
async function quietly(db: Db, task: () => Promise<void>) {
  try {
    if (await on(db)) await task();
  } catch (error) {
    console.warn('Apple Health', error);
  }
}

export const copyWorkout = (db: Db, s: Session) =>
  quietly(db, async () => {
    if (!s.endedAt || !s.exercises.some((e) => e.sets.some((x) => x.completedAt))) return;
    await health.saveWorkout({
      id: s.id,
      kind: 'strength',
      startedAt: new Date(s.startedAt),
      endedAt: new Date(s.endedAt),
    });
  });

export const copyActivity = (db: Db, a: Activity) =>
  quietly(db, () => {
    const startedAt = new Date(a.startedAt);
    return health.saveWorkout({
      id: a.id,
      kind: a.kind,
      startedAt,
      endedAt: new Date(startedAt.getTime() + a.seconds * 1000),
      metres: a.distanceM,
      kcal: a.calories,
    });
  });

export const copyWeight = (db: Db, m: BodyMetric) =>
  quietly(db, async () => {
    if (m.kind === 'weight') await health.saveWeight(m.id, m.base, new Date());
  });

/** Brings in weights from other apps and scales, and the pulse for recent workouts that have none. */
async function readIn(db: Db): Promise<void> {
  const found = await health.weights(new Date(Date.now() - YEAR * DAY_MS));
  const known = await knownMetrics(
    db,
    found.map((w) => w.id),
  );
  for (const w of found)
    if (!known.has(w.id))
      await saveEntry(db, 'body_metrics', {
        id: w.id,
        localDate: localDate(w.at),
        kind: 'weight',
        value: w.kg,
        unit: 'kg',
        base: w.kg,
        source: 'Apple Health',
      });
  const since = addDays(localDate(), -2);
  for (const s of await listSessions(db)) {
    if (s.localDate < since) break;
    if (s.heart || !s.endedAt) continue;
    const heart = summariseHeart(await health.heartRates(new Date(s.startedAt), new Date(s.endedAt)));
    if (heart) await saveHeart(db, s.id, heart);
  }
}

let lastRead = 0;

export function useHealthSync() {
  const { write } = useStore();
  const connected = useSettingText(KEY) === '1';
  useEffect(() => {
    if (!connected || !health.available) return;
    const read = () => {
      if (Date.now() - lastRead < PAUSE_MS) return;
      lastRead = Date.now();
      write(readIn).catch((error) => console.warn('Apple Health', error));
    };
    read();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && read());
    return () => sub.remove();
    // `write` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);
}

export function useHealth() {
  const setSetting = useSetSetting();
  return {
    available: health.available,
    connected: useSettingText(KEY) === '1',
    /** Returns what went wrong, or null. */
    async connect(): Promise<string | null> {
      const problem = await health.connect();
      if (!problem) await setSetting(KEY, '1');
      return problem;
    },
    disconnect: () => setSetting(KEY, '0'),
  };
}

/** Last night's sleep in hours and the resting pulse. Null when Apple Health has neither. */
export function useLastNight() {
  return useQuery('last-night', async (db) => {
    if (!(await on(db))) return null;
    try {
      const evening = new Date();
      evening.setHours(evening.getHours() < 18 ? -6 : 18, 0, 0, 0);
      const hours = hoursAsleep(await health.sleep(evening));
      const pulse = await health.restingRate(new Date(Date.now() - 2 * DAY_MS));
      return hours || pulse ? { hours: hours || null, pulse } : null;
    } catch {
      return null;
    }
  });
}

/** Whether anything from Apple Health has arrived, for the settings screen. */
export const useHealthCount = () =>
  useQuery(
    'health-count',
    async (db) => (await listEntries(db, 'body_metrics')).filter((m) => m.source === 'Apple Health').length,
  );
