import { exerciseCount } from './builder';
import { addDays, type DateKey } from './dates';
import { plannedOn, type Schedule } from './schedule';
import type { Session, SessionSet } from './session';
import { formatDuration } from './summary';
import type { Workout } from './types';
import { formatNumber } from './units';

/** Read by the Swift code in modules/lock-screen and targets/widget. Times are seconds since 1970. */
export type LockScreenState = {
  title: string;
  detail: string;
  done: number;
  total: number;
  restStart: number | null;
  restEnd: number | null;
};
export type PlannedDay = { date: DateKey; name: string; detail: string };

function setText(set: SessionSet): string {
  const weight = set.weight ? `${formatNumber(set.weight)} ${set.unit ?? ''}`.trim() : '';
  const amount = set.reps ? `${set.reps} reps` : set.seconds ? formatDuration(set.seconds) : '';
  return [weight, amount].filter(Boolean).join(' × ');
}

export function lockScreenState(session: Session): LockScreenState {
  const open = session.exercises.filter((e) => e.status !== 'skipped');
  const sets = open.flatMap((e) => e.sets);
  const left = (e: Session['exercises'][number]) => e.sets.some((s) => !s.completedAt);
  const next = open.find((e) => e.id === session.currentId && left(e)) ?? open.find(left);
  const at = next?.sets.findIndex((s) => !s.completedAt) ?? -1;
  const end = session.restEndsAt ? Date.parse(session.restEndsAt) / 1000 : null;
  return {
    title: next?.name ?? 'All sets done',
    detail: next
      ? [`Set ${at + 1} of ${next.sets.length}`, setText(next.sets[at])].filter(Boolean).join(' · ')
      : 'Finish when you are ready',
    done: sets.filter((s) => s.completedAt).length,
    total: sets.length,
    restStart: end == null ? null : end - (session.restSeconds ?? 0),
    restEnd: end,
  };
}

/** Today and the six days after it. */
export function weekAhead(schedule: Schedule, workouts: Workout[], today: DateKey): PlannedDay[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i);
    const planned = plannedOn(date, schedule).flatMap((id) => workouts.find((w) => w.id === id) ?? []);
    const count = planned.reduce((n, w) => n + exerciseCount(w).exercises, 0);
    return {
      date,
      name: planned.map((w) => w.name).join(' + '),
      detail: planned.length ? `${count} exercises` : '',
    };
  });
}
