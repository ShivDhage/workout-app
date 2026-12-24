import { joinWithNext, moveSessionGroup, splitGroup } from '@/domain/arrange';
import {
  blankSet,
  matchingSet,
  restAfter,
  setNumber,
  splitSides,
  type Session,
  type SessionExercise,
} from '@/domain/session';
import { DEFAULT_PLATES, platesFor, similarExercises, timerAt, warmupSets } from '@/domain/tools';
import type { Exercise } from '@/domain/types';
import { parseSpokenSet, wordsToDigits } from '@/domain/voice';

test('plates for one side', () => {
  expect(platesFor(225, DEFAULT_PLATES.lb)).toEqual({ side: [45, 45], total: 225 });
  expect(platesFor(185, DEFAULT_PLATES.lb)).toEqual({ side: [45, 25], total: 185 });
  expect(platesFor(45, DEFAULT_PLATES.lb)).toEqual({ side: [], total: 45 });
  expect(platesFor(101, DEFAULT_PLATES.kg).total).toBe(100);
  // Heaviest first would take 25 and get stuck at 25.
  const few = {
    bar: 20,
    plates: [
      { weight: 25, pairs: 1 },
      { weight: 15, pairs: 2 },
    ],
  };
  expect(platesFor(80, few)).toEqual({ side: [15, 15], total: 80 });
});

test('warm-up steps rise and stay under the working weight', () => {
  expect(warmupSets(200, 5, 45)).toEqual([
    { weight: 45, reps: 10 },
    { weight: 80, reps: 8 },
    { weight: 120, reps: 5 },
    { weight: 160, reps: 3 },
  ]);
  expect(warmupSets(10, 5)).toEqual([{ weight: 5, reps: 8 }]);
});

test('interval timer', () => {
  const tabata = { work: 20, rest: 10, rounds: 8 };
  expect(timerAt(tabata, 0)).toEqual({ phase: 'work', round: 1, left: 20 });
  expect(timerAt(tabata, 25)).toEqual({ phase: 'rest', round: 1, left: 5 });
  expect(timerAt(tabata, 30)).toEqual({ phase: 'work', round: 2, left: 20 });
  expect(timerAt(tabata, 230).phase).toBe('done');
});

test('rest between special sets', () => {
  const next = (over: object) => ({ ...blankSet('x'), ...over });
  expect(restAfter(next({ setType: 'drop' }), 90)).toBe(0);
  expect(restAfter(next({ setType: 'myo' }), 90)).toBe(20);
  expect(restAfter(next({ side: 'right' }), 90)).toBe(0);
  expect(restAfter(next({}), 90)).toBe(90);
  expect(splitSides([blankSet('a')], () => 'b').map((s) => [s.id, s.side])).toEqual([
    ['a', 'left'],
    ['b', 'right'],
  ]);
});

test('similar exercises share a main muscle and use what is there', () => {
  const e = (id: string, primary: string, pattern: string, equipment = 'dumbbell') =>
    ({
      id,
      name: id,
      primaryMuscles: [primary],
      secondaryMuscles: [],
      movementPattern: pattern,
      equipment,
    }) as unknown as Exercise;
  const all = [
    e('fly', 'chest', 'other'),
    e('press', 'chest', 'push'),
    e('row', 'lats', 'pull'),
    e('bar', 'chest', 'push', 'barbell'),
  ];
  const target = e('t', 'chest', 'push');
  expect(similarExercises(target, all).map((x) => x.id)).toEqual(['press', 'bar', 'fly']);
  expect(similarExercises(target, all, new Set(['dumbbell'])).map((x) => x.id)).toEqual(['press', 'fly']);
});

test('number words', () => {
  expect(wordsToDigits('one thirty five for eight')).toBe('135 for 8');
  expect(wordsToDigits('two hundred and five')).toBe('205');
  expect(wordsToDigits('twenty two point five')).toBe('22.5');
});

test('spoken sets', () => {
  expect(parseSpokenSet('135 for 8')).toEqual({ weight: 135, reps: 8 });
  expect(parseSpokenSet('sixty kilos times five RPE 9')).toEqual({ weight: 60, unit: 'kg', reps: 5, rpe: 9 });
  expect(parseSpokenSet('225 pounds, 5 reps, 2 in reserve')).toEqual({ weight: 225, unit: 'lb', reps: 5, rpe: 8 });
  expect(parseSpokenSet('12 reps')).toEqual({ reps: 12 });
  expect(parseSpokenSet('1 minute 30 seconds')).toEqual({ seconds: 90 });
  expect(parseSpokenSet('hello')).toBeNull();
});

describe('arranging a running workout', () => {
  const item = (id: string, key = id, kind = 'single') =>
    ({ id, group: { key, kind, colourIndex: 0 } }) as unknown as SessionExercise;
  const session = { exercises: [item('w', 'w', 'warmup'), item('a'), item('b'), item('c')] } as unknown as Session;
  const ids = (s: Session) => s.exercises.map((e) => e.id).join('');
  const keys = (s: Session) => s.exercises.map((e) => e.group.key).join('');

  it('moves, joins and splits', () => {
    expect(ids(moveSessionGroup(session, 'c', 1))).toBe('wcab');
    const joined = joinWithNext(session, 'a');
    expect(keys(joined)).toBe('waac');
    expect(joined.exercises[1].group.kind).toBe('superset');
    expect(ids(moveSessionGroup(joined, 'a', 2))).toBe('wcab');
    expect(keys(splitGroup(joined, 'a', () => 'n'))).toBe('wanc');
    expect(joinWithNext(session, 'c')).toBe(session);
  });
});

test('sets are matched to last time by kind, not by position', () => {
  const s = (id: string, setType: 'warmup' | 'working', side: 'both' | 'left' | 'right' = 'both') => ({
    ...blankSet(id),
    setType,
    side,
  });
  const last = [s('w1', 'warmup'), s('w2', 'warmup'), s('one', 'working'), s('two', 'working')];
  const now = [s('a', 'working'), s('b', 'working'), s('c', 'working')];
  expect(now.map((_, i) => matchingSet(now, i, last)?.id)).toEqual(['one', 'two', undefined]);
  expect(last.map((_, i) => setNumber(last, i))).toEqual([1, 2, 1, 2]);
});
