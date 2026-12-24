import { randomUUID } from 'expo-crypto';
import { useEffect } from 'react';

import { readSchedule, saveSchedule } from '@/db/schedule';
import { listSessions } from '@/db/sessions';
import { readSettings } from '@/db/settings';
import { listWorkouts } from '@/db/workouts';
import { addDays } from '@/domain/dates';
import { plannedOn, type Schedule } from '@/domain/schedule';
import { cancel, scheduleAt } from '@/platform/notifications';
import { useToast } from '@/ui/overlays';

import { useQuery, useStore } from './store';
import { useToday } from './today';

export const newScheduleId = () => randomUUID();
export const useSchedule = () => useQuery('schedule', readSchedule);

export function useScheduleChange() {
  const { write } = useStore();
  const toast = useToast();
  return (before: Schedule, after: Schedule, message: string) => {
    write((db) => saveSchedule(db, after));
    toast({ message, undo: () => write((db) => saveSchedule(db, before)) });
  };
}

const DAYS_AHEAD = 14;

/** Keeps the next two weeks of training-day reminders in step with the plan. */
export function useTrainingReminders() {
  const today = useToday();
  const data = useQuery('reminders', async (db) => {
    const settings = await readSettings(db);
    const workouts = await listWorkouts(db);
    return {
      time: settings.reminder_time ?? '',
      schedule: await readSchedule(db),
      names: new Map(workouts.map((w) => [w.id, w.name])),
      trained: new Set((await listSessions(db)).map((s) => s.localDate)),
    };
  });
  const signature = data && JSON.stringify([data.time, data.schedule, [...data.names], [...data.trained]]);

  useEffect(() => {
    if (!data) return;
    (async () => {
      for (let i = 0; i <= DAYS_AHEAD; i++) {
        const date = addDays(today, i);
        const id = `train-${i}`;
        const names = plannedOn(date, data.schedule)
          .map((w) => data.names.get(w))
          .filter(Boolean);
        if (!data.time || names.length === 0 || data.trained.has(date)) await cancel(id);
        else
          await scheduleAt(
            id,
            new Date(`${date}T${data.time}:00`),
            'Training day',
            `${names.join(' and ')} is planned today.`,
          );
      }
    })();
    // The signature covers everything in data that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, today]);
}
