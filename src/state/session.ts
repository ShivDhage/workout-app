import { randomUUID } from 'expo-crypto';
import { useEffect, useState } from 'react';

import { getExercise } from '@/db/exercises';
import {
  bestOneRepMax,
  getActiveSession,
  getSession,
  lastSets,
  listSessions,
  saveSession,
  slotsOf,
  type Slot,
} from '@/db/sessions';
import { latestWeightKg } from '@/db/diary';
import { readSettings } from '@/db/settings';
import {
  buildSession,
  NEVER,
  prefill,
  restLeft,
  sessionExercise,
  splitSides,
  swapItem,
  swapPlan,
  unswap,
  type Prefs,
  type Session,
  type SessionExercise,
} from '@/domain/session';
import { newSet } from '@/domain/builder';
import { localDate } from '@/domain/dates';
import { forWeek } from '@/domain/templates';
import { toKg } from '@/domain/units';
import type { Db } from '@/db/types';
import type { Exercise, Workout } from '@/domain/types';
import { lockScreenState } from '@/domain/lock-screen';
import { clearLockScreen, showOnLockScreen } from '@/platform/lock-screen';
import { cancel, scheduleAt } from '@/platform/notifications';
import { useToast } from '@/ui/overlays';

import { copyWorkout } from './health';
import { readActiveRun } from './program';
import { useQuery, useStore } from './store';

const REST_ID = 'rest-over';
const IDLE_ID = 'workout-idle';
const IDLE_MINUTES = 90;

export const useActiveSession = () => useQuery('active-session', getActiveSession, true);
export const useSessions = () => useQuery('sessions', listSessions);
export const useSession = (id: string) => useQuery(`session:${id}`, (db) => getSession(db, id), true);
/** Last time for each exercise of a workout, by the id of the item in it. */
export function useLastSets(session: Session | null | undefined) {
  const slots = (session?.exercises ?? []).map((e) => ({
    key: e.id,
    exerciseId: e.exerciseId,
    workoutId: session!.workoutId,
    planId: e.plan?.id ?? null,
  }));
  return useQuery(`last:${JSON.stringify(slots)}`, (db) => lastSets(db, slots));
}

/** `forMax` names the exercises that have sets planned as a percentage. */
export async function readPrefs(db: Db, forMax: Exercise[] = []): Promise<Prefs> {
  const s = await readSettings(db);
  const maxKg = new Map<string, number>();
  for (const e of forMax) {
    const max = e.trainingMax ? toKg(e.trainingMax, e.trainingMaxUnit ?? 'lb') : await bestOneRepMax(db, e.id);
    if (max) maxKg.set(e.id, max);
  }
  return {
    unit: s.unit === 'kg' ? 'kg' : 'lb',
    restSeconds: Number(s.rest_seconds ?? 90),
    maxKg,
    bodyKg: await latestWeightKg(db),
  };
}

/** Keeps the reminders and the lock screen in step with what was just saved. */
function syncReminders(session: Session) {
  if (session.status !== 'active') {
    cancel(REST_ID);
    cancel(IDLE_ID);
    clearLockScreen();
    return;
  }
  showOnLockScreen(session.name, session.startedAt, lockScreenState(session));
  if (session.restEndsAt) scheduleAt(REST_ID, new Date(session.restEndsAt), 'Rest is over', 'Time for your next set.');
  else cancel(REST_ID);
  scheduleAt(
    IDLE_ID,
    new Date(Date.now() + IDLE_MINUTES * 60_000),
    'Still working out?',
    `Finish ${session.name} to save it to your history.`,
  );
}

/** Until a workout is finished, no history or chart changes. */
const reach = (before: Session, after: Session) =>
  before.status === 'active' && after.status === 'active' ? ('live' as const) : undefined;

export function useSessionActions() {
  const { db, write } = useStore();
  const toast = useToast();

  /** Changes are applied to the stored copy, so quick taps cannot overwrite each other. */
  const update = (id: string, change: (s: Session) => Session) =>
    write(async (db) => {
      const current = await getSession(db, id);
      if (!current) return;
      const next = change(current);
      await saveSession(db, next, current);
      if (next.status === 'active') syncReminders(next);
      return reach(current, next);
    });

  return {
    update,
    /** Returns the new session's id, or the one already running. `once` is for a workout that is not saved. */
    async start(workout: Workout, once = false): Promise<string> {
      let id = '';
      await write(async (db) => {
        const running = await getActiveSession(db);
        if (running) {
          id = running.id;
          return 'live';
        }
        const ids = workout.groups.flatMap((g) => g.exercises.map((e) => e.exerciseId));
        const exercises = new Map<string, Exercise>();
        for (const exerciseId of new Set(ids)) {
          const e = await getExercise(db, exerciseId);
          if (e) exercises.set(e.id, e);
        }
        const planned = workout.groups.flatMap((g) => g.exercises);
        const forMax = planned.flatMap((e) =>
          e.sets.some((x) => x.percent) ? (exercises.get(e.exerciseId) ?? []) : [],
        );
        const run = await readActiveRun(db, localDate());
        const session = buildSession(
          run ? forWeek(workout, run.week) : workout,
          exercises,
          await lastSets(db, slotsOf(workout)),
          await readPrefs(db, forMax),
          randomUUID,
        );
        await saveSession(db, once ? { ...session, workoutId: null } : session);
        syncReminders(session);
        id = session.id;
        return 'live';
      });
      return id;
    },
    async finish(id: string) {
      let finished: Session | null = null;
      await update(id, (s) => {
        const done: Session = {
          ...s,
          status: 'finished',
          endedAt: new Date().toISOString(),
          restEndsAt: null,
          restSeconds: null,
        };
        syncReminders(done);
        finished = done;
        return done;
      });
      if (finished) copyWorkout(db, finished);
    },
    async discard(id: string) {
      await update(id, (s) => {
        const gone: Session = { ...s, status: 'discarded', endedAt: new Date().toISOString(), restEndsAt: null };
        syncReminders(gone);
        return gone;
      });
    },
    async addExercise(sessionId: string, exercise: Exercise) {
      await write(async (db) => {
        const session = await getSession(db, sessionId);
        if (!session) return;
        const last = (await lastSets(db, [slot(session, exercise)])).get('new') ?? NEVER;
        const planned = Array.from({ length: Math.max(1, last.sets.length || 3) }, () =>
          newSet(randomUUID, exercise.metricType === 'duration' ? { repsMin: null, repsMax: null, seconds: 30 } : {}),
        );
        const prefs = await readPrefs(db);
        const added = sessionExercise(
          exercise,
          null,
          { key: randomUUID(), kind: 'single', colourIndex: session.exercises.length % 3 },
          // With no plan to fit, last time is the best guess wherever it was.
          prefill(exercise, planned, { ...last, same: true }, prefs, randomUUID),
          randomUUID,
          prefs.bodyKg,
        );
        const next = { ...session, currentId: added.id, exercises: [...session.exercises, added] };
        await saveSession(db, next, session);
        syncReminders(next);
        return reach(session, next);
      });
    },
    /** Sets already logged stay in the workout; the new exercise takes over the ones that are left. */
    async swapExercise(sessionId: string, itemId: string, exercise: Exercise) {
      let old: SessionExercise | undefined;
      let added = '';
      await write(async (db) => {
        const session = await getSession(db, sessionId);
        old = session?.exercises.find((e) => e.id === itemId);
        if (!session || !old) return;
        const { plan, sets } = swapPlan(old, exercise, randomUUID);
        const last = (await lastSets(db, [slot(session, exercise, plan?.id)])).get('new') ?? NEVER;
        const prefs = await readPrefs(db, [exercise]);
        const filled = prefill(exercise, sets, last, prefs, randomUUID);
        const swapped: SessionExercise = {
          ...sessionExercise(
            exercise,
            plan,
            old.group,
            plan?.splitSides ? splitSides(filled, randomUUID) : filled,
            randomUUID,
            prefs.bodyKg,
          ),
          // With nothing logged on the old one, this takes its row, which stays open on the screen.
          ...(old.sets.some((s) => s.completedAt) ? {} : { id: old.id, note: old.note }),
          swappedFromId: old.swappedFromId ?? old.exerciseId,
        };
        added = swapped.id;
        const next = swapItem(session, itemId, swapped);
        await saveSession(db, next, session);
        syncReminders(next);
        return reach(session, next);
      });
      if (!old) return;
      const before = old;
      toast({
        message: `Swapped ${before.name} for ${exercise.name}`,
        undo: () => update(sessionId, (s) => unswap(s, before, added, randomUUID)),
      });
    },
  };
}

const slot = (session: Session, exercise: Exercise, planId: string | null = null): Slot => ({
  key: 'new',
  exerciseId: exercise.id,
  workoutId: session.workoutId,
  planId,
});

/** The current time, ticking once a second while `running`. */
export function useNow(running: boolean): number {
  // eslint-disable-next-line local/no-clock-in-render -- only the first value, the timer below replaces it
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}

export function useRest(session: Session | null | undefined) {
  const now = useNow(session?.status === 'active');
  return { now, left: session ? restLeft(session, now) : 0 };
}
