import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { weekAhead } from '@/domain/lock-screen';
import { clearLockScreen, setWidgetWeek } from '@/platform/lock-screen';
import { listenForEntries, setIconMenu, type Entry } from '@/platform/quick-actions';
import { useWorkouts } from '@/state/data';
import { useHealthSync } from '@/state/health';
import { useSchedule } from '@/state/schedule';
import { useActiveSession } from '@/state/session';
import { useToday } from '@/state/today';

const SCREENS = { start: '/start', meal: '/food/add', weight: '/body' } as const satisfies Record<Entry, string>;

/** Keeps what the phone shows outside the app up to date, and opens the right screen when it is tapped. */
export function PhoneExtras() {
  const today = useToday();
  const router = useRouter();
  const workouts = useWorkouts();
  const schedule = useSchedule();
  const active = useActiveSession();
  useHealthSync();

  useEffect(
    () => listenForEntries((entry) => setTimeout(() => router.navigate(SCREENS[entry]))),
    // The router never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const week = workouts && schedule ? JSON.stringify(weekAhead(schedule, workouts, today)) : null;
  useEffect(() => {
    if (!week) return;
    const days = JSON.parse(week) as ReturnType<typeof weekAhead>;
    setWidgetWeek(days);
    setIconMenu(days[0].name || null);
  }, [week]);

  // One left over from a workout that ended while iOS had closed the app.
  const idle = active === null;
  useEffect(() => {
    if (idle) clearLockScreen();
  }, [idle]);
  return null;
}
