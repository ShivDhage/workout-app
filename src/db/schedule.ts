import type { Override, Rule, Schedule } from '@/domain/schedule';

import { nowIso, type Db } from './types';
import { prune, upsert } from './upsert';

/** Rules and overrides for workouts that still exist and are not archived. */
export async function readSchedule(db: Db): Promise<Schedule> {
  const live = 'workout_id IN (SELECT id FROM workouts WHERE deleted_at IS NULL AND archived_at IS NULL)';
  const rules = await db.getAllAsync<{
    id: string;
    weekday: number;
    workout_id: string;
    sort_order: number;
    starts_on: string;
    ends_on: string | null;
    week: Rule['week'];
    anchor: string | null;
  }>(`SELECT * FROM schedule_rules WHERE deleted_at IS NULL AND ${live}`, []);
  const overrides = await db.getAllAsync<{
    id: string;
    date: string;
    workout_id: string;
    action: Override['action'];
    moved_to: string | null;
  }>(`SELECT * FROM schedule_overrides WHERE deleted_at IS NULL AND ${live}`, []);
  return {
    rules: rules.map((r): Rule => ({
      id: r.id,
      weekday: r.weekday,
      workoutId: r.workout_id,
      sortOrder: r.sort_order,
      startsOn: r.starts_on,
      endsOn: r.ends_on,
      week: r.week,
      anchor: r.anchor,
    })),
    overrides: overrides.map((o): Override => ({
      id: o.id,
      date: o.date,
      workoutId: o.workout_id,
      action: o.action,
      movedTo: o.moved_to,
    })),
  };
}

export async function saveSchedule(db: Db, next: Schedule): Promise<void> {
  const now = nowIso();
  const before = await readSchedule(db);
  await db.withTransactionAsync(async () => {
    for (const r of next.rules) {
      await upsert(
        db,
        'schedule_rules',
        {
          id: r.id,
          weekday: r.weekday,
          workout_id: r.workoutId,
          sort_order: r.sortOrder,
          starts_on: r.startsOn,
          ends_on: r.endsOn,
          week: r.week,
          anchor: r.anchor,
        },
        now,
      );
    }
    for (const o of next.overrides) {
      await upsert(
        db,
        'schedule_overrides',
        { id: o.id, date: o.date, workout_id: o.workoutId, action: o.action, moved_to: o.movedTo },
        now,
      );
    }
    // Only rows that were visible before can be removed, so hidden ones for archived workouts stay.
    for (const [table, was, is] of [
      ['schedule_rules', before.rules, next.rules],
      ['schedule_overrides', before.overrides, next.overrides],
    ] as const) {
      const kept = new Set(is.map((x) => x.id));
      for (const gone of was.filter((x) => !kept.has(x.id))) await prune(db, table, 'id = ?', gone.id, [''], now);
    }
  });
}
