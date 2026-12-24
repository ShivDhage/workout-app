import { useEffect } from 'react';

import { cancelAll, scheduleDaily } from '@/platform/notifications';

import { useSettings } from './data';

/** Keeps the daily water and supplement reminders in step with the plan. */
export function useNutritionReminders() {
  const plan = useSettings()?.nutrition;
  const signature = plan && JSON.stringify([plan.waterAt, plan.supplements]);
  useEffect(() => {
    if (!plan) return;
    (async () => {
      await cancelAll('food-');
      for (const hour of plan.waterAt) await scheduleDaily(`food-water-${hour}`, hour, 0, 'Water', 'Time for a glass.');
      for (const s of plan.supplements) {
        if (!s.time) continue;
        const [hour, minute] = s.time.split(':').map(Number);
        await scheduleDaily(`food-${s.id}`, hour, minute, s.name, s.dose ? `${s.dose} now.` : 'Time to take it.');
      }
    })();
    // The signature covers everything in the plan that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
