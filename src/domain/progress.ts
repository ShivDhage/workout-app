import { oneRepMax, weightKg } from './records';
import type { Session, SessionSet } from './session';

export type Point = { date: string; heaviestKg: number; oneRepMaxKg: number | null };
export type PastSession = { sessionId: string; date: string; name: string; sets: SessionSet[] };

/** Sessions that have ticked sets of this exercise, oldest first. */
export function exerciseHistory(sessions: Session[], exerciseId: string): PastSession[] {
  return sessions
    .flatMap((s) => {
      const sets = s.exercises
        .filter((e) => e.exerciseId === exerciseId)
        .flatMap((e) => e.sets.filter((x) => x.completedAt));
      return sets.length ? [{ sessionId: s.id, date: s.localDate, name: s.name, sets, at: s.startedAt }] : [];
    })
    .sort((a, b) => a.at.localeCompare(b.at))
    .map(({ at: _, ...rest }) => rest);
}

export function progressPoints(history: PastSession[]): Point[] {
  return history.flatMap((h) => {
    const working = h.sets.filter((s) => s.setType === 'working' && s.weight != null && (s.reps ?? 0) > 0);
    if (working.length === 0) return [];
    const estimates = working.map((s) => oneRepMax(weightKg(s), s.reps!)).filter((x): x is number => x != null);
    return [
      {
        date: h.date,
        heaviestKg: Math.max(...working.map(weightKg)),
        oneRepMaxKg: estimates.length ? Math.max(...estimates) : null,
      },
    ];
  });
}
