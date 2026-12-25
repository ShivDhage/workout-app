/** @jest-environment node */
import { addPoint, formatPace, routeClimb, routeMetres, routePaths, splits } from '@/domain/activity';
import type { RoutePoint } from '@/domain/diary';
import { COMMON, foodNamed, parseMeal, searchFoods } from '@/domain/foods';
import { movementPattern } from '@/domain/classify';
import { averages, EMPTY_PLAN, targetFor } from '@/domain/nutrition';
import { assemble, candidates, checkPicks, choose, readRequest } from '@/domain/request';
import { estimateMinutes } from '@/domain/estimate';
import library from '@/data/library.json';
import type { Exercise } from '@/domain/types';
import { toFood } from '@/platform/food-lookup';

const SEED_EXERCISES = library.exercises.map(
  (e) => ({ ...e, metricType: 'weight_reps', sourceId: e.key, isCustom: false }) as unknown as Exercise,
);
let n = 0;
const id = () => `id${n++}`;

describe('meals in words', () => {
  test('every everyday food is in the list', () => {
    expect(COMMON.filter((c) => !foodNamed(c.food)).map((c) => c.food)).toEqual([]);
  });
  test('amounts, units and fractions', () => {
    const read = (t: string) => parseMeal(t).map((i) => [i.name, i.portion]);
    expect(read('2 scrambled eggs, 2 slices sourdough toast, 1 tbsp butter')).toEqual([
      ['Scrambled eggs', '122 g'],
      ['Sourdough toast', '58 g'],
      ['Butter', '14 g'],
    ]);
    expect(read('200g chicken breast, 1 1/2 cups cooked white rice and half an avocado')).toEqual([
      ['Chicken breast', '200 g'],
      ['Cooked white rice', '237 g'],
      ['Avocado', '75 g'],
    ]);
    expect(read('oatmeal with blueberries')[1]).toEqual(['Blueberries', '148 g']);
  });
  test('spreads and snacks get a normal helping, not a cup', () => {
    const [toast, butter] = parseMeal('toast with butter');
    expect([toast.kcal, butter.kcal]).toEqual([77, 100]);
    expect(parseMeal('almonds')[0].portion).toBe('28 g');
    expect(parseMeal('10 almonds')[0].portion).toBe('12 g');
    expect(parseMeal('coffee with milk')[1].portion).toBe('31 g');
    expect(parseMeal('vegetables')[0].source).toMatch(/^Vegetables, mixed/);
  });
  test.each([
    ['1,5 cups rice', '237 g'],
    ['one and a half cups of rice', '237 g'],
    ['a cup and a half of rice', '237 g'],
    ['2-3 eggs', '125 g'],
    ['two or three eggs', '125 g'],
    ['3x eggs', '150 g'],
    ['eggs x3', '150 g'],
    ['half a dozen eggs', '300 g'],
    ['chicken breast 200g', '200 g'],
    ['whey 1 scoop', '30 g'],
    ['6 chicken nuggets', '96 g'],
    ['I had 2 eggs for breakfast', '100 g'],
    ['3 egg omelet', '183 g'],
  ])('%s is %s', (text, portion) => {
    expect(parseMeal(text).map((i) => i.portion)).toEqual([portion]);
  });
  test('a guess is marked, and a count of something unknown is not made up', () => {
    expect(parseMeal('turkey sandwich')[0].guess).toBe(true);
    expect(parseMeal('2 eggs')[0].guess).toBeUndefined();
    expect(parseMeal('6 spring rolls')[0]).toMatchObject({ source: null, kcal: 0 });
    // A dressing is not a salad.
    expect(parseMeal('caesar salad')[0].source).toBeNull();
  });
  test('says so when a food is unknown', () => {
    expect(parseMeal('zorblax')[0]).toMatchObject({ source: null, kcal: 0 });
  });
  test('one word of a dish does not decide what it is', () => {
    expect(parseMeal('chicken noodle soup')[0].source).toMatch(/^Soup, .*chicken noodle.*ready-to-serve/);
    expect(parseMeal('turkey sandwich')[0].source).not.toBe('Turkey, whole, breast, meat only, cooked');
  });
  test('search puts plain foods first', () => {
    expect(searchFoods('egg')[0].name).toBe('Egg, whole, cooked, hard-boiled');
  });
  test('packaged food, per serving', () => {
    expect(
      toFood({
        code: '1',
        product_name: 'Bar',
        brands: 'A,B',
        serving_quantity: '50',
        serving_size: '1 bar (50 g)',
        nutriments: { 'energy-kcal_100g': 400, proteins_100g: 40 },
      }),
    ).toMatchObject({ kcal: 200, protein: 20, brand: 'A', serving: '1 bar (50 g)' });
    expect(toFood({ product_name: 'No numbers' })).toBeNull();
  });
  test('rest days can have their own target, and averages skip days without food', () => {
    const rest = { ...EMPTY_PLAN.training, kcal: 2000 };
    const plan = { ...EMPTY_PLAN, training: { ...rest, kcal: 2400 } };
    expect(targetFor(plan, false).kcal).toBe(2400);
    expect(targetFor({ ...plan, rest }, false).kcal).toBe(2000);
    const meal = {
      id: '',
      slot: 'lunch' as const,
      name: '',
      portion: '',
      foodId: null,
      photo: null,
      protein: 0,
      carbs: 0,
      fat: 0,
    };
    expect(
      averages(
        [
          { ...meal, localDate: '2026-12-20', kcal: 1000 },
          { ...meal, localDate: '2026-12-20', kcal: 1000 },
          { ...meal, localDate: '2026-12-22', kcal: 1000 },
        ],
        '2026-12-24',
      ),
    ).toMatchObject({ kcal: 1500, days: 2 });
  });
});

describe('workouts from a request', () => {
  test('reads time, equipment and sore areas', () => {
    expect(readRequest('35 mins, dumbbells + pull-up bar only, shoulders sore')).toMatchObject({
      minutes: 35,
      equipment: ['dumbbell', 'body only'],
      avoid: ['shoulders'],
      focus: [],
    });
    expect(readRequest('an hour of heavy legs and back')).toMatchObject({ minutes: 60, goal: 'strength' });
    expect(readRequest('chest but no triceps')).toMatchObject({ focus: ['chest'], avoid: ['triceps'] });
    expect(readRequest('bodyweight, 20 minutes').equipment).toEqual(['body only']);
  });
  test('what is ruled out stays out, and only that', () => {
    expect(readRequest('chest workout with no equipment')).toMatchObject({
      focus: ['chest'],
      avoid: [],
      equipment: ['body only'],
    });
    const noBar = readRequest('back and biceps, no barbell');
    expect(noBar).toMatchObject({ focus: ['lats', 'middle back', 'biceps'], avoid: [], without: ['barbell'] });
    expect(noBar.equipment).not.toContain('barbell');
    expect(noBar.equipment).toContain('cable');
    expect(readRequest("don't train legs or arms").avoid).toEqual([
      'quadriceps',
      'hamstrings',
      'glutes',
      'calves',
      'biceps',
      'triceps',
    ]);
    expect(readRequest('chest day my shoulder is sore')).toMatchObject({ focus: ['chest'], avoid: ['shoulders'] });
    expect(readRequest('sore shoulders legs')).toMatchObject({ avoid: ['shoulders'] });
    expect(readRequest('heavy legs, bad knees')).toMatchObject({ goal: 'strength', limits: ['knees'] });
    expect(readRequest('lower back hurts, chest').avoid).toEqual(['lower back']);
    expect(readRequest('surprise me').understood).toBe(false);
  });
  test.each([
    ['Heavy legs, one hour', 60],
    ['legs, an hour and a half', 90],
    ['1h30 push', 90],
    ['half an hour of core', 30],
    ['half hour abs', 30],
    ['thirty five minutes back', 35],
    ['1 hour 15 minutes', 75],
    ['1.5 hours legs', 90],
    ['legs', 45],
  ])('%s is %i minutes', (text, minutes) => {
    expect(readRequest(text).minutes).toBe(minutes);
  });
  test('sore knees leave out squats and lunges', () => {
    const exercises = SEED_EXERCISES.map((e) => ({ ...e, movementPattern: movementPattern(e as never) }));
    const pool = candidates(exercises, readRequest('legs, knees hurt'));
    expect(pool.length).toBeGreaterThan(3);
    expect(pool.some((e) => e.movementPattern === 'squat')).toBe(false);
  });
  test.each([
    '35 mins, dumbbells only, shoulders sore',
    '20 min bodyweight',
    '60 minutes push',
    'legs',
    '45 min upper body',
  ])('%s stays within the limits', (text) => {
    const request = readRequest(text);
    const pool = candidates(SEED_EXERCISES, request, text);
    const workout = assemble(choose(pool, request), request, 'x', id)!;
    const used = workout.groups.flatMap((g) =>
      g.exercises.map((e) => SEED_EXERCISES.find((x) => x.id === e.exerciseId)!),
    );
    expect(used.length).toBeGreaterThanOrEqual(2);
    expect(estimateMinutes(workout)).toBeLessThanOrEqual(request.minutes);
    for (const e of used) {
      expect(request.equipment).toContain(e.equipment);
      expect(e.primaryMuscles.some((m) => request.avoid.includes(m))).toBe(false);
    }
  });
  test('a neutral grip pull-up is offered only when there is something to hang from', () => {
    const names = (text: string) => candidates(SEED_EXERCISES, readRequest(text), text).map((e) => e.name);
    expect(names('back, bodyweight, pull-up bar')).toContain('Neutral grip pull-up');
    expect(names('back, bodyweight')).not.toContain('Neutral grip pull-up');
  });
  test('drops made-up and repeated answers', () => {
    const pool = SEED_EXERCISES.filter((e) => e.cues).slice(0, 3);
    const picks = checkPicks(
      [
        { name: pool[0].name, sets: 99 },
        { name: pool[0].name, sets: 3 },
        { name: 'Moon press', sets: 3 },
      ],
      pool,
    );
    expect(picks).toEqual([{ exercise: pool[0], sets: 5 }]);
  });
});

describe('routes', () => {
  // About 111 m north per step of 0.001 degrees.
  const at = (i: number, extra: Partial<RoutePoint> = {}): RoutePoint => ({
    lat: 40 + i * 0.001,
    lon: -74,
    at: i * 30_000,
    alt: i,
    ...extra,
  });
  test('distance, splits and climb', () => {
    const route = Array.from({ length: 21 }, (_, i) => at(i));
    expect(routeMetres(route)).toBeCloseTo(2224, -1);
    const s = splits(route, 'km');
    expect(s.map((x) => x.label)).toEqual(['1', '2', '0.22']);
    expect(s[0].seconds).toBeCloseTo(270, -1);
    expect(routeClimb(route)).toBe(20);
    expect(routePaths(route, 300, 200)?.paths).toHaveLength(1);
  });
  test('ignores jitter, bad fixes and pauses', () => {
    let route = addPoint([], at(0), 5, 'run');
    route = addPoint(route, at(0.01, { at: 1000 }), 5, 'run');
    route = addPoint(route, at(1, { at: 2000 }), 5, 'run');
    route = addPoint(route, at(1), 80, 'run');
    expect(route).toHaveLength(1);
    route = addPoint(route, at(5, { gap: true }), 5, 'run');
    expect(routeMetres(route)).toBe(0);
  });
  test('pace and speed', () => {
    expect(formatPace('run', 1500, 5000, 'km')).toBe('5:00 /km');
    expect(formatPace('ride', 3600, 30000, 'km')).toBe('30.0 km/h');
    expect(formatPace('run', 100, 10, 'km')).toBeNull();
  });
});
