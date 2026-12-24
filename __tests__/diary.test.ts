/** @jest-environment node */
import { badges, challengeValue } from '@/domain/awards';
import { metricUnit, readings, smooth, toBase, weeklyChange } from '@/domain/body';
import type { BodyMetric } from '@/domain/diary';
import { isDuplicate, parseCsv, parseHistory, parseWhen, toSession } from '@/domain/history-import';
import { blankSet, summary, type Session } from '@/domain/session';
import { split } from '@/domain/stats';

let n = 0;
const newId = () => `id-${++n}`;
const metric = (localDate: string, value: number): BodyMetric => ({
  id: newId(),
  localDate,
  kind: 'weight',
  value,
  unit: 'kg',
  base: value,
  source: null,
});

test('body weight keeps typed values, uses one reading a day and smooths the rest', () => {
  const list = [metric('2026-01-01', 80), metric('2026-01-01', 81), metric('2026-01-15', 79)];
  const points = readings(list, 'weight', 'kg');
  expect(points.map((p) => p.value)).toEqual([81, 79]);
  expect(Math.round(readings(list, 'weight', 'lb')[0].value * 10) / 10).toBe(178.6);
  const line = smooth(points);
  expect(line[0].value).toBe(81);
  expect(line[1].value).toBeGreaterThan(79);
  expect(line[1].value).toBeLessThan(80);
  expect(weeklyChange(line)).toBeLessThan(0);
  expect(weeklyChange(line.slice(0, 1))).toBeNull();
  expect(metricUnit('waist', 'lb')).toBe('in');
  expect(toBase(10, 'in')).toBeCloseTo(25.4);
});

const session = (localDate: string, weight: number): Session => ({
  id: newId(),
  workoutId: null,
  name: 'Push',
  localDate,
  startedAt: `${localDate}T12:00:00.000Z`,
  endedAt: `${localDate}T13:00:00.000Z`,
  status: 'finished',
  note: '',
  restEndsAt: null,
  restSeconds: null,
  currentId: null,
  exercises: [
    {
      id: newId(),
      exerciseId: 'bench',
      name: 'Bench',
      group: { key: 'g', kind: 'single', colourIndex: 0 },
      plan: null,
      status: 'done',
      swappedFromId: null,
      note: '',
      sets: [{ ...blankSet(newId()), weight, unit: 'kg', reps: 10, completedAt: `${localDate}T12:10:00.000Z` }],
    },
  ],
});

test('badges and challenges are counted from the log', () => {
  const log = [session('2026-01-08', 110), session('2026-01-01', 100)];
  const list = badges(log, 1, 'kg', () => true);
  expect(list.find((b) => b.id === 'workouts-1')).toMatchObject({ earned: true, earnedOn: '2026-01-01' });
  expect(list.find((b) => b.id === 'records-1')).toMatchObject({ earned: true, earnedOn: '2026-01-08' });
  expect(list.find((b) => b.id === 'lifted-5000')).toMatchObject({ earned: false, value: 2100 });
  expect(challengeValue({ kind: 'volume', startsOn: '2026-01-02', endsOn: '2026-01-31' }, log)).toBe(1100);
  expect(challengeValue({ kind: 'days', startsOn: '2026-01-01', endsOn: '2026-01-31' }, log)).toBe(2);
});

test('the split adds up to one', () => {
  const parts = split(new Map([['chest', 6] as const, ['lats', 3] as const, ['biceps', 3] as const]));
  expect(parts.reduce((sum, p) => sum + p.share, 0)).toBeCloseTo(1);
  expect(parts[0]).toEqual({ region: 'Chest', sets: 6, share: 0.5 });
});

test('CSV cells keep commas, quotes and line breaks', () => {
  expect(parseCsv('a,b\r\n"1, ""x""\ny",2\r\n')).toEqual([
    ['a', 'b'],
    ['1, "x"\ny', '2'],
  ]);
  expect(parseCsv('a;b\n1,5;2')).toEqual([
    ['a', 'b'],
    ['1,5', '2'],
  ]);
});

test('dates that could be read two ways are refused', () => {
  expect(parseWhen('28 Mar 2025, 17:29')).toEqual(new Date(2025, 2, 28, 17, 29));
  expect(parseWhen('2025-03-28 17:29:10')).toEqual(new Date(2025, 2, 28, 17, 29, 10));
  expect(parseWhen('Mar 28, 2025, 5:29 PM')).toEqual(new Date(2025, 2, 28, 17, 29));
  expect(parseWhen('03/04/2025')).toBeNull();
  expect(parseWhen('2025-02-31')).toBeNull();
});

test('Strong exports', () => {
  const file = parseHistory(
    `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
2025-03-01 09:00:00,"Push, heavy",1h 5m,Bench Press (Barbell),W,45,10,0,0,,,
2025-03-01 09:00:00,"Push, heavy",1h 5m,Bench Press (Barbell),1,135,8,0,0,Slow,,8.5
2025-03-01 09:00:00,"Push, heavy",1h 5m,Bench Press (Barbell),Rest Timer,0,0,0,90,,,
bad,"Push, heavy",1h 5m,Bench Press (Barbell),2,135,8,0,0,,,`,
    'lb',
  );
  expect(file).toMatchObject({ format: 'Strong', unitKnown: false, skipped: 1 });
  expect(file.sessions).toHaveLength(1);
  expect(file.sessions[0]).toMatchObject({ name: 'Push, heavy', seconds: 3900 });
  expect(file.sessions[0].exercises[0].sets).toMatchObject([
    { setType: 'warmup', weight: 45, unit: 'lb' },
    { setType: 'working', weight: 135, reps: 8, rpe: 8.5, seconds: null },
  ]);
});

test('Hevy exports, with supersets, and duplicates are found', () => {
  const file = parseHistory(
    `"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
"Legs","28 Mar 2025, 17:00","28 Mar 2025, 18:00","","Squat (Barbell)","0","",0,"normal",100,5,,,
"Legs","28 Mar 2025, 17:00","28 Mar 2025, 18:00","","Leg Curl","0","",0,"dropset",40.5,12,,,9`,
    'lb',
  );
  const built = toSession(file.sessions[0], (name) => ({ id: name, name }), newId);
  expect(built.exercises.map((e) => e.group.kind)).toEqual(['superset', 'superset']);
  expect(built.exercises[0].group.key).toBe(built.exercises[1].group.key);
  expect(built.exercises[1].sets[0]).toMatchObject({ setType: 'drop', weight: 40.5, unit: 'kg' });
  expect(built.exercises[0].status).toBe('done');
  expect(summary(built)).toMatchObject({ sets: 2, seconds: 3600 });
  expect(isDuplicate(file.sessions[0], [built])).toBe(true);
  expect(isDuplicate(file.sessions[0], [{ ...built, localDate: '2025-03-27' }])).toBe(false);
});

test('Jefit exports, and other files are refused', () => {
  const file = parseHistory(
    `### ROUTINES ###
_id,name
1,A
### EXERCISE LOGS ###
_id,ename,logs,mydate
5,Barbell Bench Press,"135x10,145x8",2024-05-01
### CARDIO ###
_id
1`,
    'lb',
  );
  expect(file.format).toBe('Jefit');
  expect(file.sessions[0].exercises[0].sets.map((s) => [s.weight, s.reps])).toEqual([
    [135, 10],
    [145, 8],
  ]);
  expect(() => parseHistory('name,phone\nx,1', 'lb')).toThrow(/not a history export/);
});
