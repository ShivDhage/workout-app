import library from '@/data/library.json';
import { activateAlternate } from '@/domain/builder';
import { buildWorkout, customExercise, matchExercise, parseWorkouts } from '@/domain/import';
import { summariseSets } from '@/domain/summary';
import type { Exercise } from '@/domain/types';

let n = 0;
const newId = () => `id${n++}`;
const all = library.exercises.map((e) => ({ ...e, isCustom: false })) as unknown as Exercise[];

const TEXT = `Push day:
Warm up: Stairs [1][5 min]
Barbell bench press [4][8-10]
+ DB lateral raise [3][12]

- Chest dips [3][12,10,8]
3. Plank [3][30s]
One-arm shoulder press [4][6 each side]

# Pull day
Chin-up [3][max]
`;

describe('parseWorkouts', () => {
  it('reads headings, warm ups, supersets, lists, times and sides', () => {
    const { workouts, errors } = parseWorkouts(TEXT);
    expect(errors).toEqual([]);
    expect(workouts.map((w) => w.name)).toEqual(['Push day', 'Pull day']);
    const [stairs, bench, raise, dips, plank, press] = workouts[0].items;
    expect(stairs).toMatchObject({ name: 'Stairs', warmup: true });
    expect(stairs.sets).toEqual([{ repsMin: null, repsMax: null, seconds: 300 }]);
    expect(bench.sets).toHaveLength(4);
    expect(bench.sets[0]).toEqual({ repsMin: 8, repsMax: 10, seconds: null });
    expect(raise.superset).toBe(true);
    expect(dips.superset).toBe(false);
    expect(dips.sets.map((s) => s.repsMin)).toEqual([12, 10, 8]);
    expect(plank).toMatchObject({ name: 'Plank' });
    expect(press.eachSide).toBe(true);
  });

  it('accepts a warm up section and works without a heading', () => {
    const { workouts } = parseWorkouts('Warm up:\nStairs [1][5 min]\n\nGoblet squat [4][6]');
    expect(workouts[0].name).toBeNull();
    expect(workouts[0].items.map((i) => i.warmup)).toEqual([true, false]);
  });

  it('accepts the usual written styles', () => {
    const { workouts, errors } = parseWorkouts(
      'Bench Press 4x8-10\nSquat: 5 x 5\nDeadlift - 3 sets of 5\nPlank 3×30s\nSplit squat 3x10 each side\n' +
        'Curl (3x12)\nA1. Pull-up 4xmax\nA2) Dip 4x8\nB1 Row 3x12,10,8\nFarmer walk 2x1 min',
    );
    expect(errors).toEqual([]);
    const items = workouts[0].items;
    expect(items.map((i) => i.name)).toEqual([
      'Bench Press',
      'Squat',
      'Deadlift',
      'Plank',
      'Split squat',
      'Curl',
      'Pull-up',
      'Dip',
      'Row',
      'Farmer walk',
    ]);
    expect(items.map((i) => i.sets.length)).toEqual([4, 5, 3, 3, 3, 3, 4, 4, 3, 2]);
    expect(items.map((i) => i.superset)).toEqual([false, false, false, false, false, false, false, true, false, false]);
    expect(items[4].eachSide).toBe(true);
    expect(items[9].sets[0].seconds).toBe(60);
  });

  it('says which lines it could not read', () => {
    const { workouts, errors } = parseWorkouts('Squats, heavy\nBench [0][8]\nRow [3][lots]\n[3][8]\nCurl [3][10]');
    expect(errors.map((e) => e.line)).toEqual([1, 2, 3, 4]);
    expect(workouts[0].items.map((i) => i.name)).toEqual(['Curl']);
  });
});

describe('matchExercise', () => {
  it('matches names, short forms and plurals exactly', () => {
    for (const typed of ['DB chest press', 'Goblet squats', 'barbell bench press']) {
      expect(matchExercise(typed, all).kind).toBe('exact');
    }
  });

  it('offers a guess for a partial name and nothing for gibberish', () => {
    const close = matchExercise('Lateral raise', all);
    expect(close.kind).toBe('close');
    expect(close.exercise?.name.toLowerCase()).toContain('lateral raise');
    expect(matchExercise('Zorbing flips', all).kind).toBe('none');
  });

  it.each([
    ['Chest-supported row', 'Dumbbell Incline Row'],
    ['Ground base machine deadlift', 'Leverage Deadlift'],
    ['Overhead triceps extension', 'Standing Dumbbell Triceps Extension'],
    ['Neutral grip pull-ups', 'Neutral grip pull-up'],
    ['DB Romanian deadlift', 'DB Romanian deadlift'],
    ['Dumbbell RDL', 'DB Romanian deadlift'],
    ['Half-kneeling landmine press', 'Half-kneeling landmine press'],
  ])('knows "%s"', (typed, name) => {
    const match = matchExercise(typed, all);
    expect([match.kind, match.exercise?.name]).toEqual(['exact', name]);
  });

  it('leaves the neighbours of those names alone', () => {
    const find = (name: string) => matchExercise(name, all).exercise?.name;
    expect(find('Romanian deadlift')).toBe('Romanian deadlift');
    expect(find('RDL')).toBe('Romanian deadlift');
    expect(find('DB deadlift')).toBe('DB deadlift');
    expect(find('Pull-up')).toBe('Pull-up');
    expect(find('Reverse grip pull-up')).toBe('Chin-up');
    expect(find('Seated barbell overhead triceps extension')).toBe('Standing Overhead Barbell Triceps Extension');
    expect(find('Cable rope overhead triceps extension')).toBe('Cable Rope Overhead Triceps Extension');
    expect(find('Kettlebell overhead triceps extension')).toBe('Kettlebell Overhead Triceps Extension');
  });

  it('prefers your own exercise to a library one that matches as well', () => {
    // The plural sorts after the library's "Goblet squat", so the name must not decide.
    const mine = customExercise({ name: 'Goblet squats', sets: [] }, newId);
    expect(matchExercise('Goblet squats', [...all, mine]).exercise?.id).toBe(mine.id);
  });

  it('prefers your own exercise to one the library has under an everyday name', () => {
    const mine = customExercise({ name: 'Treadmill', sets: [] }, newId);
    expect(matchExercise('Treadmill', [...all, mine]).exercise?.id).toBe(mine.id);
    expect(matchExercise('Treadmill', all).exercise?.name).toBe('Running, Treadmill');
  });
});

describe('buildWorkout', () => {
  it('groups the warm up and supersets and keeps the sets', () => {
    const [push] = parseWorkouts(TEXT).workouts;
    const made = new Map<string, Exercise>();
    const workout = buildWorkout(
      'Push day',
      push.items,
      (item) => {
        const exercise = matchExercise(item.name, all).exercise ?? customExercise(item, newId);
        made.set(exercise.id, exercise);
        return exercise;
      },
      newId,
      1,
    );
    expect(workout.groups.map((g) => [g.kind, g.exercises.length])).toEqual([
      ['warmup', 1],
      ['superset', 2],
      ['single', 1],
      ['single', 1],
      ['single', 1],
    ]);
    expect(summariseSets(workout.groups[2].exercises[0])).toBe('12, 10, 8');
    expect(summariseSets(workout.groups[1].exercises[0])).toBe('4 × 8–10');
  });
});

// Made up, in the shape of a long written programme.
const DOCUMENT = `# My plan

## Notes

1. **Pace:** keep moving.
2. Walk 1 x a day if you can.

## Before you start

1. Wall sit: 1 × 25 sec, to wake up.
2. Swing your legs.
3. Shake your arms.

## Stages

1. **Hops, 4x a month:** skips 2 × 9, tuck jump 2 × 2.
2. **Swimming:** easy only.

## Week A: Circuit (Tue / Sat)

Rest when you like.

### Easy version

1. Wall push-up: 2 × 11-14
2. ⭐ Side lunge: 2 × 7-9 each leg
3. Bench dips: 2 × 6-7 (until you can, do floor dips 2 × 9)
4. Curl superset (cable curl + rope pressdown): 2 × 9-11
5. Bird dog: 2 × 4 per side

## Week B: Halves

### Top

1. Floor press: 3 × 4, then 1 × 4+
2. Machine fly + shrugs, back to back: 2 × 9-11 / 2 × 13-16
3. ⭐ Rope slams (Stage 2+)

### Bottom (sled day)

1. ⭐ Skipping drill
2. Sled push or wall sit: 2 × 9-11
3. Good morning, back extension or kettlebell swing: 2 × 9-11
`;

describe('a written programme', () => {
  const { workouts, errors, skipped } = parseWorkouts(DOCUMENT);

  it('keeps the workouts and leaves the rest out', () => {
    expect(workouts.map((w) => [w.name, w.week, w.focus, w.items.length])).toEqual([
      ['Circuit easy', 'A', '', 6],
      ['Top', 'B', '', 4],
      ['Bottom', 'B', 'sled day', 3],
    ]);
    expect(skipped).toEqual(['Notes', 'Before you start', 'Stages', 'Week A: Circuit (Tue / Sat)']);
    expect(errors).toEqual([]);
  });

  it('keeps remarks, swaps and add-ons as notes', () => {
    const [full, push, legs] = workouts;
    expect(full.items[1]).toMatchObject({ name: 'Side lunge', eachSide: true, note: '⭐ Optional' });
    expect(full.items[2].note).toBe('until you can, do floor dips 2 × 9');
    expect(full.items[3]).toMatchObject({ name: 'Cable curl', superset: false });
    expect(full.items[4]).toMatchObject({ name: 'Rope pressdown', superset: true });
    expect(push.items[0].sets).toHaveLength(4);
    expect(push.items[0].sets[3]).toEqual({ repsMin: 4, repsMax: null, seconds: null });
    expect(push.items.slice(1, 3).map((i) => [i.name, i.superset, i.sets[0].repsMax])).toEqual([
      ['Machine fly', false, 11],
      ['Shrugs', true, 16],
    ]);
    expect(push.items[3]).toMatchObject({ name: 'Rope slams', note: '⭐ Optional. Stage 2+' });
    expect(legs.items[0]).toMatchObject({ name: 'Skipping drill' });
    expect(legs.items[1]).toMatchObject({ name: 'Sled push', alternates: [{ name: 'Wall sit' }] });
    expect(legs.items[2]).toMatchObject({ name: 'Good morning' });
    expect(legs.items[2].alternates.map((a) => a.name)).toEqual(['Back extension', 'Kettlebell swing']);
  });
});

describe('matching movements', () => {
  const find = (name: string) => matchExercise(name, all).exercise?.name;
  it('keeps the word that names the movement over the equipment', () => {
    expect(find('Barbell Romanian deadlift')).toBe('Romanian deadlift');
    expect(find('Pull-ups')).toBe('Pull-up');
  });
});

describe('items with no target', () => {
  it('shows no made-up numbers, but still says max when the text did', () => {
    const { workouts } = parseWorkouts(
      '## Bottom\n\n1. ⭐ Skipping drill\n2. Dips: 1 x max\n3. Squat: 3 x 5\n4. Lunge: 3 x 5',
    );
    expect(workouts[0].items.slice(0, 2).map((i) => summariseSets(withIds(i)))).toEqual(['', '1 × max']);
  });
});
const withIds = (item: { sets: object[]; eachSide: boolean }) =>
  ({
    eachSide: item.eachSide,
    sets: item.sets.map((s, i) => ({ ...s, id: String(i), setType: 'working', weight: null, weightUnit: null })),
  }) as never;

describe('alternates', () => {
  const text = [
    '## Back',
    '',
    '1. Bench dips: 2 × 4-6 (until you can, do floor dips 2 × 9-11, rope pressdowns or band dips)',
    '2. Good morning: 2 × 9 (until you can, do back extensions + wall sits)',
    '3. Floor press: 2 × 7 (Stage 1 option: wall push-up 4 × 7)',
    '4. Sled push: 2 × 4 (Stage 3: pair with sprints)',
  ].join('\n');
  const { items } = parseWorkouts(text).workouts[0];

  it('reads the stand-ins a remark offers, with their own sets where given', () => {
    expect(items.map((i) => i.alternates.map((a) => [a.name, a.sets.length, a.sets[0].repsMin]))).toEqual([
      [
        ['Floor dips', 2, 9],
        ['Rope pressdowns', 2, 4],
        ['Band dips', 2, 4],
      ],
      [],
      [['Wall push-up', 4, 7]],
      [],
    ]);
    expect(items[1].note).toContain('back extensions + wall sits');
  });

  it('switches to an alternate and back without losing anything', () => {
    const made = new Map<string, Exercise>();
    const built = buildWorkout(
      'Back',
      items,
      (i) => made.get(i.name) ?? (made.set(i.name, customExercise(i, newId)), made.get(i.name)!),
      newId,
      0,
    );
    const item = built.groups[0].exercises[0];
    const swapped = activateAlternate(item, 0, newId);
    expect(swapped.sets[0].repsMin).toBe(9);
    const back = activateAlternate(swapped, 0, newId);
    expect([back.exerciseId, back.sets.map((s) => s.repsMin), back.alternates]).toEqual([
      item.exerciseId,
      item.sets.map((s) => s.repsMin),
      item.alternates,
    ]);
  });
});

describe('alternates with their own sets', () => {
  const read = (line: string) => {
    const [item] = parseWorkouts(line).workouts[0].items;
    const alternates = item.alternates.map((a) => [a.name, a.sets.length, a.sets[0].repsMin]);
    return [item.name, item.sets.length, item.sets[0].repsMin, alternates];
  };

  it('takes the numbers next to each name, and shares the first ones otherwise', () => {
    expect(read('Bench dips [2][4-6] or floor dips [4][9-11] or rope pressdown')).toEqual([
      'Bench dips',
      2,
      4,
      [
        ['Floor dips', 4, 9],
        ['Rope pressdown', 2, 4],
      ],
    ]);
    expect(read('Bench dips or floor dips [2][4] or shrugs or rope pressdown 3x13')).toEqual([
      'Bench dips',
      2,
      4,
      [
        ['Floor dips', 2, 4],
        ['Shrugs', 3, 13],
        ['Rope pressdown', 3, 13],
      ],
    ]);
  });

  it('takes AMRAP after a name as how it is done, not as another lift', () => {
    expect(read('Floor press AMRAP [1][4+]')).toEqual(['Floor press', 1, 4, []]);
  });

  it('makes an exercise with no sets known one that is lifted, not timed', () => {
    expect(customExercise({ name: 'Sled push', sets: [] }, newId).metricType).toBe('weight_reps');
  });

  it('knows the usual names for cardio machines', () => {
    expect(matchExercise('Jump rope', all).exercise?.name).toBe('Rope Jumping');
    expect(matchExercise('Rower', all).exercise?.name).toBe('Rowing, Stationary');
    // Not "Air Bike", which is an exercise for the abs.
    expect(matchExercise('Bike', all).exercise?.name).toBe('Bicycling, Stationary');
  });
});
