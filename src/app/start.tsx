import { Redirect, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { localDate } from '@/domain/dates';
import { plannedOn } from '@/domain/schedule';
import { useWorkouts } from '@/state/data';
import { useSchedule } from '@/state/schedule';
import { useActiveSession, useSessionActions, useSessions } from '@/state/session';

let starting = false;

/** Opened from the widget, the app icon, Siri and Shortcuts. Starts what is planned and still to do today. */
export default function StartScreen() {
  const router = useRouter();
  const workouts = useWorkouts();
  const schedule = useSchedule();
  const sessions = useSessions();
  const active = useActiveSession();
  const actions = useSessionActions();
  const ready = workouts && schedule && sessions && active !== undefined;
  const today = localDate();
  const done = new Set(sessions?.filter((s) => s.localDate === today).map((s) => s.workoutId));
  const next = ready
    ? plannedOn(today, schedule)
        .filter((id) => !done.has(id))
        .map((id) => workouts.find((w) => w.id === id))
        .find((w) => w && !w.archivedAt && w.groups.length > 0)
    : undefined;

  useEffect(() => {
    if (active || !next || starting) return;
    starting = true;
    actions
      .start(next)
      .then(() => router.replace('/session'))
      .finally(() => (starting = false));
    // The rest is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, next?.id]);

  if (!ready || next) return active ? <Redirect href="/session" /> : null;
  return <Redirect href={active ? '/session' : '/'} />;
}
