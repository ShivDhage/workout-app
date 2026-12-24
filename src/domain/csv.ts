import type { Session } from './session';

const cell = (value: string | number | null) => {
  if (value == null) return '';
  let text = String(value);
  // Stops spreadsheet programs from running a name or note as a formula.
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export function setsCsv(sessions: Session[]): string {
  const rows = [
    [
      'date',
      'workout',
      'exercise',
      'set',
      'set_type',
      'weight',
      'unit',
      'reps',
      'seconds',
      'completed_at',
      'note',
      'side',
      'rpe',
    ],
  ];
  const out: (string | number | null)[][] = [...rows];
  for (const s of [...sessions].reverse()) {
    for (const e of s.exercises) {
      e.sets.forEach((set, i) => {
        if (!set.completedAt) return;
        out.push([
          s.localDate,
          s.name,
          e.name,
          i + 1,
          set.setType,
          set.weight,
          set.weight == null ? null : set.unit,
          set.reps,
          set.seconds,
          set.completedAt,
          e.note,
          set.side,
          set.rpe,
        ]);
      });
    }
  }
  return out.map((r) => r.map(cell).join(',')).join('\r\n');
}
