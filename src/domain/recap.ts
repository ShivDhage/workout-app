import { exerciseHistory, progressPoints } from './progress';
import { summary, type Session } from './session';
import type { Exercise, Muscle, WeightUnit } from './types';
import { fromKg } from './units';

/** `period` is the start of a date, such as 2026 or 2026-12. Null when nothing was logged. */
export function recapOf(
  sessions: Session[],
  exercises: Map<string, Exercise>,
  period: string,
  title: string,
  unit: WeightUnit,
) {
  const inside = sessions.filter((s) => s.localDate.startsWith(period));
  if (inside.length === 0) return null;
  const totals = inside.map(summary);
  const sum = (read: (t: (typeof totals)[number]) => number) => totals.reduce((n, t) => n + read(t), 0);
  const volume = Math.round(
    fromKg(
      sum((t) => t.volumeKg),
      unit,
    ),
  );
  const muscles = new Map<Muscle, number>();
  const names = new Map<string, string>();
  for (const s of inside)
    for (const e of s.exercises) {
      const sets = e.sets.filter((x) => x.completedAt && x.setType !== 'warmup').length;
      if (!sets) continue;
      names.set(e.exerciseId, e.name);
      for (const m of exercises.get(e.exerciseId)?.primaryMuscles ?? []) muscles.set(m, (muscles.get(m) ?? 0) + sets);
    }
  const best = [...names]
    .flatMap(([id, name]) => {
      const kg = Math.max(0, ...progressPoints(exerciseHistory(inside, id)).map((p) => p.heaviestKg));
      return kg > 0 ? [{ name, kg }] : [];
    })
    .sort((a, b) => b.kg - a.kg)
    .slice(0, 3);
  return {
    title,
    subtitle: 'My training recap',
    numbers: [
      { value: String(inside.length), label: inside.length === 1 ? 'workout' : 'workouts' },
      { value: `${Math.round(sum((t) => t.seconds) / 3600)} h`, label: 'training' },
      { value: sum((t) => t.sets).toLocaleString(), label: 'working sets' },
      {
        value: volume >= 10_000 ? `${Math.round(volume / 1000)}k` : volume.toLocaleString(),
        label: `${unit} lifted`,
      },
    ],
    best: best.map((b) => ({ name: b.name, value: `${Math.round(fromKg(b.kg, unit) * 10) / 10} ${unit}` })),
    muscles: [...muscles]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([m]) => m),
  };
}
