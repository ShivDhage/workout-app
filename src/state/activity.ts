// The run or ride being recorded. It lives outside React, because readings keep coming with the screen locked.
import { useSyncExternalStore } from 'react';

import { readSettings, writeSetting } from '@/db/settings';
import { addPoint, routeClimb, routeMetres } from '@/domain/activity';
import { localDate } from '@/domain/dates';
import type { Activity, ActivityKind, RoutePoint } from '@/domain/diary';
import { addReading, type Heart } from '@/domain/heart';
import { startTracking, stopTracking, type Fix } from '@/platform/track';

import { json, newId, useSetSetting, useSettingText } from './data';
import { useDiary } from './diary';
import { useStore } from './store';

export type LiveActivity = {
  id: string;
  kind: ActivityKind;
  startedAt: string;
  /** Moving time before the last pause. */
  banked: number;
  /** Null while paused. */
  resumedAt: number | null;
  route: RoutePoint[];
  /** The next reading starts a new stretch. */
  gap: boolean;
  background: boolean;
  /** Pulse from a strap. */
  heart?: Heart | null;
};

const KEY = 'live_activity';
const SAVE_EVERY = 10_000;
let live: LiveActivity | null = null;
let savedAt = 0;
let keep: ((text: string) => void) | null = null;
const listeners = new Set<() => void>();

function set(next: LiveActivity | null, now = false) {
  live = next;
  listeners.forEach((l) => l());
  if (now || Date.now() - savedAt > SAVE_EVERY) {
    savedAt = Date.now();
    keep?.(live ? JSON.stringify(live) : '');
  }
}

function onFix({ accuracy, ...fix }: Fix) {
  if (!live || live.resumedAt == null) return;
  const route = addPoint(live.route, live.gap ? { ...fix, gap: true } : fix, accuracy, live.kind);
  if (route !== live.route) set({ ...live, route, gap: false });
}

/** Adds a reading from the strap to the average. */
export function onPulse(bpm: number) {
  if (live?.resumedAt != null) set({ ...live, heart: addReading(live.heart ?? null, bpm) });
}

export const liveSeconds = (a: LiveActivity, now = Date.now()) =>
  Math.floor(a.banked + (a.resumedAt == null ? 0 : (now - a.resumedAt) / 1000));

/** Read through a function, so a component never holds on to an old value. */
const peek = () => live;

export function useLiveActivity() {
  const { db, write } = useStore();
  const diary = useDiary();
  const setSetting = useSetSetting();
  const stored = useSettingText(KEY);
  const current = useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, peek);
  const connect = () => {
    keep = (text) => write((db) => writeSetting(db, KEY, text, newId()), true);
  };
  const track = async (): Promise<string | null> => {
    connect();
    const result = await startTracking(onFix);
    if (!result.ok) return result.why;
    const now = peek();
    if (now) set({ ...now, background: result.background, resumedAt: Date.now(), gap: true }, true);
    return null;
  };
  /** Brings back one that was cut off, paused at its last reading. */
  const recover = (left: LiveActivity) => {
    connect();
    const last = left.route.at(-1)?.at ?? left.resumedAt ?? 0;
    set({ ...left, banked: liveSeconds(left, Math.max(last, left.resumedAt ?? 0)), resumedAt: null, gap: true }, true);
  };
  return {
    current,
    /** One that was cut off when the app closed. It can be continued or saved. */
    left: current ? null : json<LiveActivity | null>(stored, null),
    /** Returns what is wrong, or null when it is recording. */
    async start(kind: ActivityKind) {
      // The stored copy is the only one of a run that was cut off, so it is never written over.
      if (peek() || json<LiveActivity | null>((await readSettings(db))[KEY], null))
        return 'Another activity is not finished yet. Save or discard it first.';
      connect();
      set(
        {
          id: newId(),
          kind,
          startedAt: new Date().toISOString(),
          banked: 0,
          resumedAt: null,
          route: [],
          gap: false,
          background: false,
        },
        true,
      );
      const problem = await track();
      if (problem) set(null, true);
      return problem;
    },
    pause() {
      const now = peek();
      if (!now) return;
      set({ ...now, banked: liveSeconds(now), resumedAt: null, gap: true }, true);
      stopTracking();
    },
    resume: track,
    recover,
    async finish(): Promise<string | null> {
      const a = peek();
      if (!a) return null;
      await stopTracking();
      const metres = routeMetres(a.route);
      const activity: Activity = {
        id: a.id,
        kind: a.kind,
        localDate: localDate(new Date(a.startedAt)),
        startedAt: a.startedAt,
        seconds: liveSeconds(a),
        distanceM: metres > 0 ? Math.round(metres) : null,
        climbM: routeClimb(a.route),
        calories: null,
        averageHr: a.heart ? Math.round(a.heart.average) : null,
        details: null,
        route: a.route.length > 1 ? a.route : null,
        note: '',
      };
      await diary.log('activities', activity);
      set(null, true);
      await setSetting(KEY, '');
      return a.id;
    },
    async discard() {
      await stopTracking();
      set(null, true);
      await setSetting(KEY, '');
    },
  };
}
