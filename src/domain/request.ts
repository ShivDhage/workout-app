// Builds a workout from a written request. The words set the limits here, and the exercises always come from the
// library. The phone's own model can make the choice within the same limits, and its answer is checked again.
import { emptyWorkout, newItem, newSet } from './builder';
import { estimateMinutes } from './estimate';
import { EASIER, KIT_EQUIPMENT, TEMPLATES, type Goal, type Limit } from './templates';
import type { Equipment, Exercise, Muscle, NewId, Workout, WorkoutGroup } from './types';
import { wordsToDigits } from './voice';

export type Request = {
  minutes: number;
  equipment: Equipment[];
  /** Empty means the whole body. */
  focus: Muscle[];
  avoid: Muscle[];
  /** Joints to go easy on. */
  limits: Limit[];
  /** Equipment that was ruled out by name. */
  without: Equipment[];
  goal: Goal;
  /** False when nothing in the words was recognised, so everything here is the usual. */
  understood: boolean;
};

type Named = { muscles?: Muscle[]; limits?: Limit[]; kit?: Equipment[]; bare?: true };
// Longer names come first, so "lower back" is not also "back". A joint alone is only ever something to spare.
const NAMES: [string, Named][] = [
  ['lower back|low back|spine', { muscles: ['lower back'], limits: ['lower back'] }],
  ['upper body', { muscles: ['chest', 'middle back', 'lats', 'shoulders', 'biceps', 'triceps'] }],
  ['lower body|legs?', { muscles: ['quadriceps', 'hamstrings', 'glutes', 'calves'] }],
  ['pull[- ]?up bars?', { kit: ['body only'] }],
  ['knees?', { limits: ['knees'] }],
  ['wrists?', { limits: ['wrists'] }],
  ['chest|pecs?', { muscles: ['chest'] }],
  ['back(?! to\\b| at\\b|[- ]?squat)|lats?', { muscles: ['lats', 'middle back'] }],
  ['shoulders?|delts?', { muscles: ['shoulders'], limits: ['shoulders'] }],
  ['traps?', { muscles: ['traps'] }],
  ['neck', { muscles: ['neck'] }],
  ['forearms?|grip', { muscles: ['forearms'] }],
  ['biceps?', { muscles: ['biceps'] }],
  ['triceps?', { muscles: ['triceps'] }],
  ['arms?', { muscles: ['biceps', 'triceps'] }],
  ['quads?|thighs?', { muscles: ['quadriceps'] }],
  ['hamstrings?|hams', { muscles: ['hamstrings'] }],
  ['glutes?|butt|hips?', { muscles: ['glutes'] }],
  ['cal(?:f|ves)', { muscles: ['calves'] }],
  ['abs?|core|abdominals?|stomach', { muscles: ['abdominals'] }],
  ['push(?![- ]?ups?)', { muscles: ['chest', 'shoulders', 'triceps'] }],
  ['pull(?![- ]?ups?)', { muscles: ['lats', 'middle back', 'biceps'] }],
  ['dumb[- ]?bells?|dbs?', { kit: ['dumbbell'] }],
  ['bar[- ]?bells?', { kit: ['barbell'] }],
  ['kettle[- ]?bells?', { kit: ['kettlebells'] }],
  ['bands?', { kit: ['bands'] }],
  ['cables?', { kit: ['cable'] }],
  ['machines?', { kit: ['machine'] }],
  ['equipment|weights|gym|gear|kit', { bare: true }],
];
const NAME = new RegExp(NAMES.map(([r]) => `\\b(${r})\\b`).join('|'), 'g');
/** "no", "skip": what comes next is ruled out. */
const BEFORE =
  /\b(?:no|not(?! (?:too|much|only|just|sure|very|long|heavy))|don'?t|do not|without|skip|avoid|avoiding|except|excluding|easy on|careful with|spare|rest(?:ing)?(?= (?:my|the)\b)|rest day for)\b/g;
/** "sore": what it is said of is ruled out, before it or after it. */
const ACHE =
  /\b(?:sore|hurts?|hurting|injur(?:y|ed|ies)|pain(?:ful)?|aches?|aching|achy|tired|tight|stiff|bad|strained|tweaked)\b/g;
const JOIN = /^\s*(?:(?:and|or|nor|&|\+|\/)\s+)?(?:(?:my|the|no|any)\s+)*$/;

type Found = Named & { start: number; end: number; out: boolean };

/** Everything named in one phrase, and whether it is asked for or ruled out. */
function named(phrase: string): Found[] {
  const found: Found[] = [...phrase.matchAll(NAME)].map((m) => ({
    ...NAMES[m.slice(1).findIndex((g) => g !== undefined)][1],
    start: m.index,
    end: m.index + m[0].length,
    out: false,
  }));
  // Names joined by "and" or "or" share a fate, but not muscles with equipment.
  const groups: Found[][] = [];
  for (const f of found) {
    const last = groups.at(-1)?.at(-1);
    const between = last ? phrase.slice(last.end, f.start) : '';
    const joined = last && /\S/.test(between) && JOIN.test(between) && !last.kit === !f.kit && !last.bare === !f.bare;
    if (joined) groups.at(-1)!.push(f);
    else groups.push([f]);
  }
  const rule = (group: Found[] | undefined) => group?.forEach((f) => (f.out = true));
  for (const m of phrase.matchAll(BEFORE)) {
    const from = m.index + m[0].length;
    const next = groups.find((g) => g[0].start >= from);
    const between = next ? phrase.slice(from, next[0].start) : '';
    if (between.trim().split(/\s+/).length <= 4 && !/\b(?:with|just|only|using|for)\b/.test(between)) rule(next);
  }
  for (const m of phrase.matchAll(ACHE)) {
    const from = m.index + m[0].length;
    const after = groups.find((g) => g[0].start >= from && /^\s*(?:my |the )?$/.test(phrase.slice(from, g[0].start)));
    const before = groups.filter((g) => g.at(-1)!.end <= m.index).at(-1);
    rule(after ?? before);
  }
  return found;
}

/** Minutes asked for, or null. Reads "45 min", "1h30", "half an hour" and "an hour and a half". */
function minutesIn(t: string): number | null {
  const words = t
    .replace(/\bthree quarters of an hour\b|\b3 quarters of an hour\b/g, '45 min')
    .replace(/\bquarter of an hour\b/g, '15 min')
    .replace(/\b(?:half an|a half|half) hour\b/g, '30 min')
    .replace(/\ban? hour\b/g, '1 hour')
    .replace(/\b(\d+) hours? and a half\b/g, '$1.5 hours');
  const hours = /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)(?:\s*(?:and\s+)?(\d{1,2})(?!\s*(?:x|sets?|reps?))\b)?/.exec(words);
  const mins = /(\d+)\s*(?:minutes?|mins?|m)\b/.exec(words);
  const total = (hours ? Number(hours[1]) * 60 : 0) + Number(hours?.[2] ?? mins?.[1] ?? 0);
  return total || null;
}

/** Reads limits from plain words. What is not said comes from `known`: the setup answers and the current gym. */
export function readRequest(text: string, known: { equipment?: Equipment[]; goal?: Goal } = {}): Request {
  const phrases = text
    .toLowerCase()
    .replace(/’/g, "'")
    .split(/[,;\n]|\.(?!\d)|\bbut\b|\bhowever\b/)
    // Number words become digits. This also turns "pull-up" into "pull up".
    .map((p) => ` ${wordsToDigits(p)} `);
  const t = phrases.join(',');
  const found = phrases.flatMap(named);
  const all = <T>(out: boolean, of: (f: Found) => T[] | undefined) => [
    ...new Set(found.filter((f) => f.out === out).flatMap((f) => of(f) ?? [])),
  ];
  const avoid = all(true, (f) => f.muscles);
  const focus = all(false, (f) => f.muscles).filter((m) => !avoid.includes(m));
  // "Knees" is never something to train, so naming them at all means going easy on them.
  const limits = [
    ...new Set([...all(true, (f) => f.limits), ...all(false, (f) => (f.muscles ? undefined : f.limits))]),
  ];
  const without = all(true, (f) => f.kit);
  const kit = all(false, (f) => f.kit).filter((e) => !without.includes(e));
  const bare =
    found.some((f) => f.bare && f.out) || /\bbody ?weight\b|\bcalisthenics\b|\bhotel\b|\bhome with nothing\b/.test(t);
  const base: Equipment[] = bare
    ? [...kit, 'body only']
    : kit.length
      ? [...kit, 'body only']
      : (known.equipment ?? KIT_EQUIPMENT.gym);
  const equipment = [...new Set(base)].filter((e) => !without.includes(e));
  const minutes = minutesIn(t);
  const goal: Goal | null = /\bstrength\b|\bstrong(?:er)?\b|(?<!\b(?:not|too|nothing|no) )\bheavy\b/.test(t)
    ? 'strength'
    : /\bmuscle\b|\bhypertrophy\b|\bsize\b/.test(t)
      ? 'muscle'
      : /\bcardio\b|\bconditioning\b|\bsweat\b|\bendurance\b/.test(t)
        ? 'fitness'
        : null;
  return {
    minutes: Math.min(120, Math.max(10, Math.round(minutes ?? 45))),
    equipment: equipment.length ? equipment : ['body only'],
    focus,
    avoid,
    limits,
    without,
    goal: goal ?? known.goal ?? 'muscle',
    understood:
      found.length > 0 || bare || minutes !== null || goal !== null || /\b(?:full|whole|total) body\b/.test(t),
  };
}

/** Whether a sore joint rules an exercise out. The programs swap the same ones. */
const strains = (e: Exercise, limit: Limit) =>
  !!EASIER[limit][e.sourceId ?? ''] ||
  (limit === 'knees' && e.movementPattern === 'squat') ||
  (limit === 'lower back' && e.movementPattern === 'hinge' && e.equipment === 'barbell');

const TEMPLATE_KEYS = new Set(TEMPLATES.flatMap((t) => t.lines.map((l) => l.replace(/^\+ /, '').split(' ')[0])));
const NEEDS_BAR = new Set(['Pullups', 'Chin-Up', 'custom:neutral-grip-pull-up', 'Hanging_Leg_Raise']);

/** Well-known exercises that fit the limits, plus your own. */
export function candidates(all: Exercise[], request: Request, text = ''): Exercise[] {
  const bar = request.equipment.length > 2 || /pull-?\s?up|\bbar\b/i.test(text);
  return all.filter(
    (e) =>
      (e.cues || e.isCustom || TEMPLATE_KEYS.has(e.sourceId ?? '')) &&
      e.primaryMuscles.length > 0 &&
      request.equipment.includes(e.equipment) &&
      (bar || !NEEDS_BAR.has(e.sourceId ?? '')) &&
      !request.limits.some((limit) => strains(e, limit)) &&
      !e.primaryMuscles.some((m) => request.avoid.includes(m)) &&
      // A sore helper muscle rules out the big lifts that lean on it. Rows only hold the shoulders still.
      !(
        e.mechanic === 'compound' &&
        e.secondaryMuscles.some(
          (m) => request.avoid.includes(m) && !(m === 'shoulders' && e.movementPattern === 'pull'),
        )
      ) &&
      (request.focus.length === 0 || e.primaryMuscles.some((m) => request.focus.includes(m))),
  );
}

const WHOLE_BODY: Muscle[] = [
  'quadriceps',
  'chest',
  'middle back',
  'hamstrings',
  'shoulders',
  'lats',
  'glutes',
  'abdominals',
];
const REPS: Record<Goal, { big: [number, number]; small: [number, number]; rest: number }> = {
  strength: { big: [4, 6], small: [8, 12], rest: 150 },
  muscle: { big: [6, 10], small: [10, 15], rest: 90 },
  fitness: { big: [12, 15], small: [15, 20], rest: 45 },
};
export type Pick = { exercise: Exercise; sets: number };

/** One exercise per muscle in turn, big lifts first, with the ones you have not done lately before the rest. */
export function choose(pool: Exercise[], request: Request, recent: ReadonlySet<string> = new Set()): Pick[] {
  const order = request.focus.length ? request.focus : WHOLE_BODY;
  const rank = (e: Exercise) =>
    (e.mechanic === 'compound' ? 0 : 4) + (recent.has(e.id) ? 1 : 0) + (e.cues ? 0 : 2) + (e.isCustom ? 1 : 0);
  const left = [...pool].sort((a, b) => rank(a) - rank(b));
  const picks: Pick[] = [];
  const seen = new Set<string>();
  for (let round = 0; round < 3; round++)
    for (const muscle of order) {
      const next = left.find((e) => !seen.has(e.id) && e.primaryMuscles.includes(muscle));
      if (!next) continue;
      seen.add(next.id);
      picks.push({ exercise: next, sets: 3 });
    }
  return picks;
}

/** Keeps what the model named if it is allowed, without repeats and with a sensible number of sets. */
export function checkPicks(answer: { name: string; sets: number }[], pool: Exercise[]): Pick[] {
  const byName = new Map(pool.map((e) => [e.name.toLowerCase(), e]));
  const seen = new Set<string>();
  return answer.flatMap(({ name, sets }) => {
    const exercise = byName.get(name.trim().toLowerCase());
    if (!exercise || seen.has(exercise.id)) return [];
    seen.add(exercise.id);
    return [{ exercise, sets: Math.min(5, Math.max(2, Math.round(sets) || 3)) }];
  });
}

/** Adds exercises while they fit in the time. Returns null when nothing does. */
export function assemble(picks: Pick[], request: Request, name: string, newId: NewId): Workout | null {
  const scheme = REPS[request.goal];
  const workout = emptyWorkout(newId, name, 0);
  for (const { exercise, sets } of picks) {
    const big = exercise.mechanic === 'compound';
    const [low, high] = big ? scheme.big : scheme.small;
    const timed = exercise.metricType === 'duration';
    const group: WorkoutGroup = {
      id: newId(),
      kind: 'single',
      colourIndex: workout.groups.length % 3,
      exercises: [
        {
          ...newItem(newId, exercise),
          restSeconds: big ? scheme.rest : Math.min(scheme.rest, 75),
          sets: Array.from({ length: sets }, () =>
            newSet(newId, timed ? { repsMin: null, repsMax: null, seconds: 40 } : { repsMin: low, repsMax: high }),
          ),
        },
      ],
    };
    const longer = { ...workout, groups: [...workout.groups, group] };
    // Estimates round to 5 minutes, so a small overshoot is within the error.
    if (workout.groups.length > 0 && estimateMinutes(longer) > request.minutes) continue;
    workout.groups = longer.groups;
    if (workout.groups.length === 9) break;
  }
  return workout.groups.length ? workout : null;
}

export function requestName(request: Request): string {
  const has = (...m: Muscle[]) => m.every((x) => request.focus.includes(x));
  const area =
    request.focus.length === 0
      ? 'Full body'
      : has('chest', 'middle back')
        ? 'Upper body'
        : has('quadriceps', 'hamstrings')
          ? 'Legs'
          : has('chest', 'shoulders')
            ? 'Push'
            : has('middle back', 'biceps')
              ? 'Pull'
              : request.focus.includes('middle back')
                ? 'Back'
                : request.focus[0].replace(/^./, (c) => c.toUpperCase());
  return `${area}, ${request.minutes} min`;
}
