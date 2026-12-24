import {
  addExercise,
  duplicateWorkout,
  emptyWorkout,
  groupWithNext,
  moveGroup,
  moveItem,
  removeExercise,
  ungroup,
  updateItem,
} from '@/domain/builder';
import { movementPattern, metricType } from '@/domain/classify';
import { estimateMinutes } from '@/domain/estimate';
import { bodyMap, mainMuscles } from '@/domain/muscles';
import { searchExercises } from '@/domain/search';
import { summariseSets } from '@/domain/summary';
import type { Exercise, PlannedSet, Workout } from '@/domain/types';
import { parseTime, parseYouTubeId, youTubeEmbedHtml } from '@/domain/youtube';

let n = 0;
const newId = () => `id-${++n}`;
const exercise = (id: string, patch: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  aliases: [],
  primaryMuscles: ['chest'],
  secondaryMuscles: [],
  equipment: 'dumbbell',
  mechanic: 'compound',
  movementPattern: 'push',
  metricType: 'weight_reps',
  cues: null,
  instructions: '',
  pinnedNote: '',
  defaultRestSeconds: null,
  weightStep: null,
  unitOverride: null,
  trackRecords: true,
  isCustom: false,
  sourceId: id,
  ...patch,
});
const set = (patch: Partial<PlannedSet>): PlannedSet => ({
  id: newId(),
  setType: 'working',
  repsMin: 6,
  repsMax: 6,
  weight: null,
  weightUnit: null,
  seconds: null,
  ...patch,
});
const build = (...ids: string[]) =>
  ids.reduce((w, id) => addExercise(w, exercise(id), newId), emptyWorkout(newId, 'A', 1));
const shape = (w: Workout) => w.groups.map((g) => g.exercises.map((e) => e.exerciseId).join('+'));

describe('set summaries', () => {
  const four = [1, 2, 3, 4].map(() => set({}));
  it('writes the compact forms', () => {
    expect(summariseSets({ sets: four, eachSide: false })).toBe('4 × 6');
    expect(summariseSets({ sets: four, eachSide: true })).toBe('4 × 6 each side');
    expect(summariseSets({ sets: [12, 10, 8].map((r) => set({ repsMin: r, repsMax: r })), eachSide: false })).toBe(
      '12, 10, 8',
    );
    expect(summariseSets({ sets: [set({ repsMin: 8, repsMax: 12 })], eachSide: false })).toBe('1 × 8–12');
    expect(summariseSets({ sets: [set({ repsMin: null, repsMax: null, seconds: 300 })], eachSide: false })).toBe(
      '5 min',
    );
    expect(summariseSets({ sets: [], eachSide: false })).toBe('No sets yet');
  });
});

describe('builder', () => {
  it('adds, groups, splits and removes', () => {
    let w = build('a', 'b', 'c');
    w = groupWithNext(w, w.groups[0].id);
    expect(shape(w)).toEqual(['a+b', 'c']);
    expect(w.groups.map((g) => [g.kind, g.colourIndex])).toEqual([
      ['superset', 0],
      ['single', 1],
    ]);
    expect(shape(ungroup(w, w.groups[0].id, newId))).toEqual(['a', 'b', 'c']);
    w = removeExercise(w, w.groups[0].exercises[0].id);
    expect(w.groups[0].kind).toBe('single');
  });

  it('keeps the warm up first', () => {
    let w = build('a', 'b');
    w = addExercise(w, exercise('stairs', { metricType: 'duration' }), newId, true);
    expect(shape(w)).toEqual(['stairs', 'a', 'b']);
    expect(w.groups[0].exercises[0].sets).toHaveLength(1);
    expect(shape(moveGroup(w, w.groups[2].id, 0))).toEqual(['stairs', 'b', 'a']);
    expect(moveGroup(w, w.groups[0].id, 2)).toBe(w);
  });

  it('moves within a superset, then moves the whole group', () => {
    let w = build('a', 'b', 'c');
    w = groupWithNext(w, w.groups[0].id);
    const [a, b] = w.groups[0].exercises;
    expect(shape(moveItem(w, b.id, -1))).toEqual(['b+a', 'c']);
    expect(shape(moveItem(w, a.id, -1))).toEqual(['a+b', 'c']);
    expect(shape(moveItem(w, b.id, 1))).toEqual(['c', 'a+b']);
  });

  it('duplicates with new ids and does not change the original', () => {
    const w = build('a');
    const copy = duplicateWorkout(w, newId, 2);
    expect(copy.name).toBe('A copy');
    expect(copy.groups[0].exercises[0].id).not.toBe(w.groups[0].exercises[0].id);
    expect(updateItem(w, w.groups[0].exercises[0].id, { note: 'x' })).not.toBe(w);
    expect(w.groups[0].exercises[0].note).toBe('');
  });
});

describe('estimate and muscles', () => {
  it('is zero when empty and rounds to five minutes', () => {
    expect(estimateMinutes(emptyWorkout(newId, 'A', 1))).toBe(0);
    expect(estimateMinutes(build('a', 'b', 'c')) % 5).toBe(0);
  });
  it('main muscles win on the body map and skip the warm up', () => {
    expect(bodyMap(['glutes'], ['abductors', 'abdominals'])).toEqual([
      { slug: 'gluteal', intensity: 2 },
      { slug: 'abs', intensity: 1 },
    ]);
    let w = build('a');
    w = addExercise(w, exercise('walk', { primaryMuscles: ['calves'] }), newId, true);
    expect(
      mainMuscles(
        w,
        new Map([
          ['a', exercise('a')],
          ['walk', exercise('walk', { primaryMuscles: ['calves'] })],
        ]),
      ),
    ).toEqual(['chest']);
  });
});

describe('dataset rules', () => {
  const raw = (name: string, force = 'push', equipment = 'dumbbell') => ({
    name,
    force,
    equipment,
    category: 'strength',
    primaryMuscles: ['chest' as const],
  });
  it('derives movement patterns and metrics', () => {
    expect(movementPattern(raw('Romanian Deadlift', 'pull'))).toBe('hinge');
    expect(movementPattern(raw('Goblet Squat'))).toBe('squat');
    expect(movementPattern(raw("Farmer's Walk"))).toBe('carry');
    expect(movementPattern(raw('Bench Press'))).toBe('push');
    expect(metricType(raw('Plank', 'static', 'body only'))).toBe('duration');
    expect(metricType(raw('Dips - Chest Version', 'push', 'other'))).toBe('bodyweight_load');
    expect(metricType(raw('Dip Machine', 'push', 'machine'))).toBe('weight_reps');
  });
});

describe('search', () => {
  const all = [
    exercise('Dumbbell Bench Press', { name: 'DB chest press', aliases: ['Dumbbell Bench Press'] }),
    exercise('Cable Row', { equipment: 'cable', primaryMuscles: ['lats'] }),
  ];
  it('matches names, aliases and the DB short form, and filters', () => {
    expect(searchExercises(all, 'bench').map((e) => e.name)).toEqual(['DB chest press']);
    expect(searchExercises(all, 'db press')).toHaveLength(1);
    expect(searchExercises(all, '', { equipment: 'cable' }).map((e) => e.name)).toEqual(['Cable Row']);
    expect(searchExercises(all, 'row', { muscle: 'chest' })).toEqual([]);
  });
});

describe('YouTube', () => {
  it('reads the usual link forms and rejects others', () => {
    const id = 'dQw4w9WgXcQ';
    for (const link of [
      id,
      `https://youtu.be/${id}?t=3`,
      `https://www.youtube.com/watch?v=${id}&x=1`,
      `youtube.com/shorts/${id}`,
      `https://m.youtube.com/embed/${id}`,
    ]) {
      expect(parseYouTubeId(link)).toBe(id);
    }
    expect(parseYouTubeId(`https://evil.com/watch?v=${id}`)).toBeNull();
    expect(parseYouTubeId('https://youtube.com/watch?v=short')).toBeNull();
    expect(() => youTubeEmbedHtml("'};x//", null, null, 'https://a.b')).toThrow();
  });
  it('parses times', () => {
    expect([parseTime('90'), parseTime('1:30'), parseTime(''), parseTime('1:99'), parseTime('abc')]).toEqual([
      90,
      90,
      null,
      null,
      null,
    ]);
  });
});
