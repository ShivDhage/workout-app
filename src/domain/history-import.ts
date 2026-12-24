// Reads training history exported by Strong, Hevy, Jefit and this app into sessions.
import { localDate } from './dates';
import { nameWords } from './import';
import { blankSet, withStatus, type Session, type SessionSet } from './session';
import type { NewId, SetType, WeightUnit } from './types';

export type HistoryFormat = 'Strong' | 'Hevy' | 'Jefit' | 'Workout';
type Row = Record<string, string>;
type LoggedExercise = {
  name: string;
  note: string;
  group: string | null;
  sets: Omit<SessionSet, 'id' | 'completedAt'>[];
};
export type HistorySession = {
  name: string;
  startedAt: Date;
  seconds: number;
  note: string;
  exercises: LoggedExercise[];
};
export type HistoryFile = {
  format: HistoryFormat;
  /** False when the file does not say which unit its weights are in. */
  unitKnown: boolean;
  sessions: HistorySession[];
  /** Lines that could not be read. */
  skipped: number;
};

/** Splits CSV text into cells, with quotes, line breaks inside quotes, and commas, semicolons or tabs. */
export function parseCsv(text: string, separator?: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const head = clean.slice(0, clean.search(/[\r\n]|$/));
  const sep =
    separator ?? [',', ';', '\t'].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a), ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    if (row.some((c) => c.trim())) rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (clean[i + 1] === '"') cell += clean[++i];
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  endRow();
  return rows;
}

const label = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

const number = (text: string | undefined): number | null => {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return null;
  // 72,5 is a decimal comma, and 1,250 is a thousands separator.
  const plain = /^-?\d+,\d{1,2}$/.test(trimmed) ? trimmed.replace(',', '.') : trimmed.replaceAll(',', '');
  const value = Number(plain);
  return Number.isFinite(value) && value >= 0 ? value : null;
};

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Times in these files are the phone's local time. Reads only layouts that cannot be mistaken for another. */
export function parseWhen(text: string): Date | null {
  const t = text.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(t);
  let parts: number[] | null = null;
  if (m) {
    if (/Z$|[+-]\d{2}:?\d{2}$/.test(t) && m[4]) {
      const exact = new Date(t);
      return Number.isNaN(exact.getTime()) ? null : exact;
    }
    parts = [+m[1], +m[2] - 1, +m[3], +(m[4] ?? 12), +(m[5] ?? 0), +(m[6] ?? 0)];
  } else {
    m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]*\.? (\d{4}),? (\d{1,2}):(\d{2})/.exec(t);
    if (m) parts = [+m[3], MONTHS.indexOf(m[2].toLowerCase()), +m[1], +m[4], +m[5], 0];
    else {
      m = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2})(?:\s*([AP]M))?/i.exec(t);
      if (m) {
        const hour = m[6] ? (+m[4] % 12) + (/p/i.test(m[6]) ? 12 : 0) : +m[4];
        parts = [+m[3], MONTHS.indexOf(m[1].toLowerCase()), +m[2], hour, +m[5], 0];
      }
    }
  }
  if (!parts || parts[1] < 0 || parts[1] > 11) return null;
  const date = new Date(parts[0], parts[1], parts[2], parts[3], parts[4], parts[5]);
  return date.getDate() === parts[2] ? date : null;
}

/** "1h 5m", "45min", "1:05:00" or plain seconds. */
function parseDuration(text: string | undefined): number {
  const t = (text ?? '').trim();
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(+t);
  if (/^\d+(:\d{2}){1,2}$/.test(t)) return t.split(':').reduce((sum, p) => sum * 60 + +p, 0);
  const part = (unit: string) => Number(new RegExp(`(\\d+)\\s*${unit}`, 'i').exec(t)?.[1] ?? 0);
  return part('h') * 3600 + part('m') * 60 + part('s');
}

const SET_TYPES: Record<string, SetType> = {
  w: 'warmup',
  warmup: 'warmup',
  warm_up: 'warmup',
  d: 'drop',
  drop: 'drop',
  dropset: 'drop',
  drop_set: 'drop',
  f: 'failure',
  failure: 'failure',
  amrap: 'amrap',
  rest_pause: 'rest_pause',
  myo: 'myo',
  cluster: 'cluster',
};

function set(values: Partial<SessionSet>): Omit<SessionSet, 'id' | 'completedAt'> {
  const { id: _, completedAt: _c, ...blank } = blankSet('');
  return { ...blank, ...values };
}

const positive = (n: number | null) => (n != null && n > 0 ? n : null);

/** Gathers rows into sessions and exercises, keeping the order of the file. */
function collect(rows: Row[], read: (row: Row) => Reading | null | 'skip') {
  const sessions = new Map<string, HistorySession>();
  let skipped = 0;
  for (const row of rows) {
    const r = read(row);
    if (r === 'skip') continue;
    if (!r) {
      skipped += 1;
      continue;
    }
    const key = `${r.startedAt.getTime()}|${r.session}`;
    const session = sessions.get(key) ?? {
      name: r.session.trim() || 'Workout',
      startedAt: r.startedAt,
      seconds: r.seconds,
      note: r.sessionNote,
      exercises: [],
    };
    sessions.set(key, session);
    let exercise = session.exercises.find((e) => e.name === r.exercise);
    if (!exercise) session.exercises.push((exercise = { name: r.exercise, note: '', group: r.group, sets: [] }));
    if (r.note && !exercise.note.includes(r.note)) exercise.note = [exercise.note, r.note].filter(Boolean).join('\n');
    exercise.sets.push(r.set);
  }
  return { sessions: [...sessions.values()], skipped };
}
type Reading = {
  session: string;
  startedAt: Date;
  seconds: number;
  sessionNote: string;
  exercise: string;
  note: string;
  group: string | null;
  set: Omit<SessionSet, 'id' | 'completedAt'>;
};

const toRows = (table: string[][]): Row[] => {
  const names = table[0].map(label);
  return table.slice(1).map((cells) => Object.fromEntries(names.map((n, i) => [n, cells[i] ?? ''])));
};

function readStrong(rows: Row[], unit: WeightUnit) {
  const columns = Object.keys(rows[0] ?? {});
  const known: WeightUnit | null = columns.includes('weight_kg')
    ? 'kg'
    : columns.some((c) => /^weight_lbs?$/.test(c))
      ? 'lb'
      : rows.some((r) => r.weight_unit)
        ? 'lb'
        : null;
  const metres = (r: Row) => {
    const plain = number(r.distance_meters ?? r.distance_m);
    if (plain != null) return positive(plain);
    const value = number(r.distance_km ?? r.distance_miles ?? r.distance);
    const miles = r.distance_miles != null || /mi/i.test(r.distance_unit ?? '') || (!r.distance_unit && unit === 'lb');
    return value ? Math.round(value * (r.distance_km != null ? 1000 : miles ? 1609.344 : 1000)) : null;
  };
  return {
    unitKnown: known !== null,
    ...collect(rows, (r) => {
      const order = label(r.set_order ?? '');
      if (order === 'rest_timer' || order === 'note') return 'skip';
      const startedAt = parseWhen(r.date ?? '');
      const exercise = r.exercise_name?.trim();
      if (!startedAt || !exercise) return null;
      const weight = positive(number(r.weight ?? r.weight_kg ?? r.weight_lbs ?? r.weight_lb));
      const rowUnit = r.weight_unit ? (/kg/i.test(r.weight_unit) ? 'kg' : 'lb') : (known ?? unit);
      return {
        session: r.workout_name ?? '',
        startedAt,
        seconds: parseDuration(r.duration ?? r.workout_duration ?? r.duration_sec),
        sessionNote: r.workout_notes ?? '',
        exercise,
        note: r.notes ?? '',
        group: null,
        set: set({
          setType: SET_TYPES[order] ?? 'working',
          weight,
          unit: weight == null ? null : rowUnit,
          reps: positive(number(r.reps)),
          seconds: positive(number(r.seconds)),
          distanceM: metres(r),
          rpe: positive(number(r.rpe)),
        }),
      };
    }),
  };
}

function readHevy(rows: Row[]) {
  return {
    unitKnown: true,
    ...collect(rows, (r) => {
      const startedAt = parseWhen(r.start_time ?? '');
      const exercise = r.exercise_title?.trim();
      if (!startedAt || !exercise) return null;
      const end = parseWhen(r.end_time ?? '');
      const kg = r.weight_kg != null;
      const weight = positive(number(r.weight_kg ?? r.weight_lbs));
      const far = number(r.distance_km ?? r.distance_miles);
      return {
        session: r.title ?? '',
        startedAt,
        seconds: end ? Math.max(0, (end.getTime() - startedAt.getTime()) / 1000) : 0,
        sessionNote: r.description ?? '',
        exercise,
        note: r.exercise_notes ?? '',
        group: r.superset_id?.trim() || null,
        set: set({
          setType: SET_TYPES[label(r.set_type ?? '')] ?? 'working',
          weight,
          unit: weight == null ? null : kg ? 'kg' : 'lb',
          reps: positive(number(r.reps)),
          seconds: positive(number(r.duration_seconds)),
          distanceM: far ? Math.round(far * (r.distance_km != null ? 1000 : 1609.344)) : null,
          rpe: positive(number(r.rpe)),
        }),
      };
    }),
  };
}

/** Jefit writes one file with a table per section, and all sets of an exercise in one "135x10,145x8" cell. */
function readJefit(text: string, unit: WeightUnit) {
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((l) => /^#+\s*EXERCISE LOGS/i.test(l));
  const body = lines.slice(at + 1);
  const end = body.findIndex((l) => /^#{3,}/.test(l) && !/^#+$/.test(l));
  const table = parseCsv((end < 0 ? body : body.slice(0, end)).filter((l) => !/^#+$/.test(l.trim())).join('\n'));
  const rows = table.length ? toRows(table) : [];
  const flat = rows.flatMap((r) =>
    (r.logs ?? '')
      .split(',')
      .filter(Boolean)
      .map((log) => ({ ...r, log })),
  );
  return {
    unitKnown: false,
    ...collect(flat, (r) => {
      const startedAt = parseWhen(r.mydate ?? r.date ?? '');
      const m = /^\s*([\d.]+)x(\d+)/.exec(r.log);
      const exercise = (r.ename ?? r.exercise_name)?.trim();
      if (!startedAt || !m || !exercise) return null;
      const weight = positive(+m[1]);
      return {
        session: 'Jefit workout',
        startedAt,
        seconds: 0,
        sessionNote: '',
        exercise,
        note: '',
        group: null,
        set: set({ weight, unit: weight == null ? null : unit, reps: positive(+m[2]) }),
      };
    }),
  };
}

function readOwn(rows: Row[]) {
  return {
    unitKnown: true,
    ...collect(rows, (r) => {
      const day = parseWhen(r.date ?? '');
      const at = parseWhen(r.completed_at ?? '');
      const exercise = r.exercise?.replace(/^'(?=[=+\-@])/, '').trim();
      if (!day || !exercise) return null;
      // Only the day is stored per workout, so the start is set to noon and corrected below.
      const weight = positive(number(r.weight));
      return {
        session: (r.workout ?? '').replace(/^'(?=[=+\-@])/, ''),
        startedAt: day,
        seconds: at ? 3600 : 0,
        sessionNote: '',
        exercise,
        note: (r.note ?? '').replace(/^'(?=[=+\-@])/, ''),
        group: null,
        set: set({
          setType: SET_TYPES[r.set_type] ?? 'working',
          weight,
          unit: weight == null ? null : r.unit === 'kg' ? 'kg' : 'lb',
          reps: positive(number(r.reps)),
          seconds: positive(number(r.seconds)),
          side: r.side === 'left' || r.side === 'right' ? r.side : 'both',
          rpe: positive(number(r.rpe)),
        }),
      };
    }),
  };
}

/** `unit` is used for weights when the file does not name one. Throws when the file is not recognised. */
export function parseHistory(text: string, unit: WeightUnit): HistoryFile {
  if (/^#+\s*EXERCISE LOGS/im.test(text)) return { format: 'Jefit', ...readJefit(text, unit) };
  const table = parseCsv(text);
  const rows = table.length > 1 ? toRows(table) : [];
  const has = (...names: string[]) => names.every((n) => rows[0] && n in rows[0]);
  if (has('exercise_title', 'start_time')) return { format: 'Hevy', ...readHevy(rows) };
  if (has('exercise_name', 'set_order', 'date')) return { format: 'Strong', ...readStrong(rows, unit) };
  if (has('exercise', 'set_type', 'completed_at')) return { format: 'Workout', ...readOwn(rows) };
  throw new Error('This file is not a history export from Strong, Hevy, Jefit or this app.');
}

const nameKey = (name: string) => nameWords(name).join(' ');

/** Same day and either the same start (to the minute) or the same name. */
export function isDuplicate(incoming: HistorySession, existing: Session[]): boolean {
  const day = localDate(incoming.startedAt);
  return existing.some(
    (s) =>
      s.localDate === day &&
      (Math.abs(new Date(s.startedAt).getTime() - incoming.startedAt.getTime()) < 60_000 ||
        nameKey(s.name) === nameKey(incoming.name)),
  );
}

export function toSession(
  incoming: HistorySession,
  exerciseFor: (name: string) => { id: string; name: string },
  newId: NewId,
): Session {
  const at = incoming.startedAt.toISOString();
  const groups = new Map<string, { key: string; index: number }>();
  let colour = 0;
  return {
    id: newId(),
    workoutId: null,
    name: incoming.name,
    localDate: localDate(incoming.startedAt),
    startedAt: at,
    endedAt: new Date(incoming.startedAt.getTime() + incoming.seconds * 1000).toISOString(),
    status: 'finished',
    note: incoming.note,
    restEndsAt: null,
    restSeconds: null,
    currentId: null,
    exercises: incoming.exercises.map((e) => {
      const exercise = exerciseFor(e.name);
      let group = e.group ? groups.get(e.group) : undefined;
      if (!group) {
        group = { key: newId(), index: colour++ % 3 };
        if (e.group) groups.set(e.group, group);
      }
      const paired = e.group && incoming.exercises.filter((x) => x.group === e.group).length > 1;
      return withStatus({
        id: newId(),
        exerciseId: exercise.id,
        name: exercise.name,
        group: { key: group.key, kind: paired ? 'superset' : 'single', colourIndex: group.index },
        plan: null,
        status: 'pending',
        swappedFromId: null,
        note: e.note,
        sets: e.sets.map((s) => ({ ...s, id: newId(), completedAt: at })),
      });
    }),
  };
}
