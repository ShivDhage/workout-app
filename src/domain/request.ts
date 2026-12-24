// Builds a workout from a written request. The words set the limits here, and the exercises always come from the
// library. The phone's own model can make the choice within the same limits, and its answer is checked again.
import { emptyWorkout, newItem, newSet } from './builder';
import { estimateMinutes } from './estimate';
import { KIT_EQUIPMENT, TEMPLATES, type Goal } from './templates';
import type { Equipment, Exercise, Muscle, NewId, Workout, WorkoutGroup } from './types';

export type Request = {
  minutes: number;
  equipment: Equipment[];
  /** Empty means the whole body. */
  focus: Muscle[];
  avoid: Muscle[];
  goal: Goal;
};

const AREAS: [RegExp, Muscle[]][] = [
  [/\bchest\b|\bpecs?\b/, ['chest']],
  [/\bback\b|\blats?\b/, ['lats', 'middle back']],
  [/\bshoulders?\b|\bdelts?\b/, ['shoulders']],
  [/\bbiceps?\b/, ['biceps']],
  [/\btriceps?\b/, ['triceps']],
  [/\barms?\b/, ['biceps', 'triceps']],
  [/\blegs?\b|\blower body\b/, ['quadriceps', 'hamstrings', 'glutes', 'calves']],
  [/\bquads?\b/, ['quadriceps']],
  [/\bhamstrings?\b|\bhams\b/, ['hamstrings']],
  [/\bglutes?\b|\bbutt\b/, ['glutes']],
  [/\bcal(f|ves)\b/, ['calves']],
  [/\babs?\b|\bcore\b|\babdominals?\b/, ['abdominals']],
  [/\bpush\b/, ['chest', 'shoulders', 'triceps']],
  [/\bpull\b(?!-?\s?up)/, ['lats', 'middle back', 'biceps']],
  [/\bupper body\b/, ['chest', 'middle back', 'lats', 'shoulders', 'biceps', 'triceps']],
];
const KIT_WORDS: [RegExp, Equipment[]][] = [
  [/\bdumb-?\s?bells?\b|\bdbs?\b/, ['dumbbell']],
  [/\bbar-?bells?\b/, ['barbell']],
  [/\bkettle-?bells?\b/, ['kettlebells']],
  [/\bbands?\b/, ['bands']],
  [/\bcables?\b/, ['cable']],
  [/\bmachines?\b/, ['machine']],
  [/\bpull-?\s?up bar\b/, ['body only']],
];
const NOT = /\b(sore|hurts?|hurting|injur\w*|pain\w*|tired|avoid|skip|no|not|without|rest(ing)?|easy on|except)\b/;

const areas = (text: string) => [...new Set(AREAS.flatMap(([r, m]) => (r.test(text) ? m : [])))];

/** Reads limits from plain words. What is not said comes from `known`: the setup answers and the current gym. */
export function readRequest(text: string, known: { equipment?: Equipment[]; goal?: Goal } = {}): Request {
  const t = text.toLowerCase();
  // Each phrase either asks for an area or rules it out: "legs, shoulders sore", "chest but no triceps".
  const phrases = t.split(/[,;.\n]|\bbut\b|\band my\b/);
  const avoid = areas(phrases.filter((p) => NOT.test(p)).join(' , '));
  const focus = areas(phrases.filter((p) => !NOT.test(p)).join(' , ')).filter((m) => !avoid.includes(m));
  const hours = /(\d+(?:\.\d+)?|an?|half an)\s*(?:hours?|hrs?|h)\b/.exec(t);
  const mins = /(\d+)\s*-?\s*(?:minutes?|mins?|m)\b/.exec(t);
  const spoken = hours ? { a: 60, an: 60, 'half an': 30 }[hours[1]] : null;
  const minutes = (hours ? (spoken ?? Number(hours[1]) * 60) : 0) + (mins ? Number(mins[1]) : 0);
  const nothing = /\bbody-?\s?weight\b|\bno (equipment|weights|gym)\b|\bhotel\b|\bat home with nothing\b/.test(t);
  const named = KIT_WORDS.flatMap(([r, e]) =>
    r.test(phrases.filter((p) => !/\bno\b|\bwithout\b/.test(p)).join(' , ')) ? e : [],
  );
  return {
    minutes: Math.min(120, Math.max(10, minutes || 45)),
    equipment: nothing
      ? ['body only']
      : named.length
        ? [...new Set<Equipment>([...named, 'body only'])]
        : (known.equipment ?? KIT_EQUIPMENT.gym),
    focus,
    avoid,
    goal: /\bstrength\b|\bstrong\b|\bheavy\b/.test(t)
      ? 'strength'
      : /\bmuscle\b|\bhypertrophy\b|\bsize\b/.test(t)
        ? 'muscle'
        : /\bcardio\b|\bconditioning\b|\bsweat\b|\bendurance\b/.test(t)
          ? 'fitness'
          : (known.goal ?? 'muscle'),
  };
}

const TEMPLATE_KEYS = new Set(TEMPLATES.flatMap((t) => t.lines.map((l) => l.replace(/^\+ /, '').split(' ')[0])));
const NEEDS_BAR = new Set(['Pullups', 'Chin-Up', 'Hanging_Leg_Raise']);

/** Well-known exercises that fit the limits, plus your own. */
export function candidates(all: Exercise[], request: Request, text = ''): Exercise[] {
  const bar = request.equipment.length > 2 || /pull-?\s?up|\bbar\b/i.test(text);
  return all.filter(
    (e) =>
      (e.cues || e.isCustom || TEMPLATE_KEYS.has(e.sourceId ?? '')) &&
      e.primaryMuscles.length > 0 &&
      request.equipment.includes(e.equipment) &&
      (bar || !NEEDS_BAR.has(e.sourceId ?? '')) &&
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
