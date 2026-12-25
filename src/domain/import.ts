// Workouts typed or pasted as text, one exercise per line: "Bench press [4][8-10]", or the common "4x8-10" and
// "4 sets of 8".
import { emptyWorkout, newSet, tidy } from './builder';
import type { Exercise, NewId, Workout, WorkoutExercise, WorkoutGroup } from './types';

export type ImportSet = { repsMin: number | null; repsMax: number | null; seconds: number | null };
export type ImportItem = {
  /** Unique in one import. A line holding two exercises gives two items. */
  key: string;
  name: string;
  warmup: boolean;
  /** Joins the exercise above in a superset. */
  superset: boolean;
  eachSide: boolean;
  sets: ImportSet[];
  /** Whatever the line said beyond names, sets and reps. Kept, never dropped. */
  note: string;
  /** Stand-ins the line offered, such as "Sled push or wall sit". */
  alternates: ImportAlternate[];
};
export type ImportAlternate = { name: string; sets: ImportSet[]; eachSide: boolean };
export type WeekLetter = 'A' | 'B';
export type ImportWorkout = {
  name: string | null;
  focus: string;
  /** From a "Week A" or "Week B" heading. */
  week: WeekLetter | null;
  items: ImportItem[];
};
export type ImportError = { line: number; text: string; reason: string };
export type ImportResult = {
  workouts: ImportWorkout[];
  errors: ImportError[];
  /** Headings of parts of a document that hold no workout. */
  skipped: string[];
};

const MAX_SETS = 20;

// "8", "8-10", "5+", "12,10,8", "max", "30s", "5 min", "15-20 sec"
const AMOUNT = String.raw`\d+(?:\.\d+)?(?:\s*(?:-|–|—|to)\s*\d+)?\+?(?:\s*(?:seconds?|secs?|minutes?|mins?|reps?|s)(?![a-z]))?`;
const EFFORT = String.raw`(?:max|amrap|failure|${AMOUNT}(?:\s*,\s*\d+\+?(?![\d.]|\s*(?:x|×)))*)`;
const TIMES = String.raw`(?:x|×|\*|sets?\s*(?:of|x|×))`;
/** One "4x8-10", wherever it sits in a line. */
const SPEC = new RegExp(String.raw`(?<![\d.])(\d{1,2})\s*${TIMES}\s*(${EFFORT})`, 'i');
const SIDES = /(?:^|\s+|,\s*)(?:each|per)\s+(?:side|leg|arm)\b|\s+each$|\/\s*side\b/i;

function parseEffort(text: string): ImportSet | null {
  const t = text.trim().toLowerCase();
  // repsMin 0 with no top means "max". All null means no target was given.
  if (t === 'max' || t === 'amrap' || t === 'failure') return { repsMin: 0, repsMax: null, seconds: null };
  const time = t.match(/^(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|to)\s*(\d+))?\s*(s|secs?|seconds?|mins?|minutes?)$/);
  if (time) {
    // A range of time keeps the longer end as the target.
    const seconds = Math.round(Number(time[2] ?? time[1]) * (time[3].startsWith('m') ? 60 : 1));
    return seconds > 0 ? { repsMin: null, repsMax: null, seconds } : null;
  }
  const reps = t.match(/^(\d+)(?:\s*(?:-|–|—|to)\s*(\d+))?(\+)?(?:\s*reps?)?$/);
  if (!reps) return null;
  const a = Number(reps[1]);
  const b = reps[2] ? Number(reps[2]) : a;
  if (a < 1 || b < 1) return null;
  // "5+" means at least five.
  return { repsMin: Math.min(a, b), repsMax: reps[3] ? null : Math.max(a, b), seconds: null };
}

/** A set count and an effort: "8", "8-10", "12,10,8", "max" or a time. */
function parseSets(count: string, effort: string): ImportSet[] | string {
  const n = Number(count.trim().replace(/\s*sets?$/i, ''));
  if (!Number.isInteger(n) || n < 1 || n > MAX_SETS) return `The number of sets must be 1 to ${MAX_SETS}.`;
  const parts = effort
    .trim()
    .split(/\s*,\s*/)
    .map(parseEffort);
  if (parts.length > MAX_SETS || parts.some((p) => !p)) {
    return 'Reps look like 8, 8-10, 5+, 12,10,8 or max. Times look like 30s or 5 min.';
  }
  const list = parts as ImportSet[];
  // A list of reps says how many sets there are.
  return list.length > 1 ? list : Array.from({ length: n }, () => ({ ...list[0] }));
}

type Parsed = {
  names: string[];
  sets: ImportSet[][];
  eachSide: boolean;
  notes: string[];
  /** Alternates written with their own sets, as in "A [3][5] or B [3][10]". */
  offers?: ImportAlternate[];
};

/** Reads one exercise line. Null means it has no sets and reps at all. */
function readLine(line: string): Parsed | string | null {
  const notes: string[] = [];
  let text = line;
  let eachSide = false;

  const brackets = text.match(/^(.*?)\s*\[([^\]]*)\]\s*\[([^\]]*)\]\s*(.*)$/);
  if (brackets) {
    const effort = brackets[3].replace(SIDES, '');
    eachSide = effort !== brackets[3] || SIDES.test(` ${brackets[4]}`);
    const sets = parseSets(brackets[2], effort);
    if (typeof sets === 'string') return sets;
    const after = brackets[4].replace(SIDES, '').trim();
    if (after) notes.push(after);
    return { names: [brackets[1].trim()], sets: [sets], eachSide, notes };
  }

  // "Arms superset (curl + extension)" names its two exercises in the brackets.
  text = text.replace(/^[^(:]*\bsuperset\s*\(([^()]*\+[^()]*)\)/i, '$1');
  // "(3x12)" is the sets themselves. Any other bracket is a remark.
  text = text.replace(/\(([^()]*)\)/g, (_, inner: string) => {
    if (new RegExp(String.raw`^\s*\d{1,2}\s*${TIMES}\s*${EFFORT}\s*$`, 'i').test(inner)) return ` ${inner}`;
    notes.push(inner.trim());
    return '';
  });

  const first = text.match(SPEC);
  if (!first) return null;
  const names = text.slice(0, first.index).replace(/[\s:,|–—-]+$/, '');
  let rest = text.slice(first.index);
  const groups: ImportSet[][] = [[]];
  for (;;) {
    const spec = rest.match(new RegExp(`^${SPEC.source}`, 'i'));
    if (!spec) break;
    const sets = parseSets(spec[1], spec[2]);
    if (typeof sets === 'string') return sets;
    groups[groups.length - 1].push(...sets);
    rest = rest.slice(spec[0].length);
    const side = rest.match(new RegExp(`^(?:${SIDES.source})`, 'i'));
    if (side) {
      eachSide = true;
      rest = rest.slice(side[0].length);
    }
    // "/" moves on to the second exercise of a pair; "then" and "+" add more sets to this one.
    const next = rest.match(/^\s*(\/|,?\s*then\s+|\+|,)\s*(?=\d)/i);
    if (!next) break;
    if (next[1] === '/') groups.push([]);
    rest = rest.slice(next[0].length);
  }
  const left = rest.replace(/^[\s,.;:–—-]+/, '').trim();
  if (left) notes.push(left);

  let title = names.replace(/,?\s*back[\s-]to[\s-]back$/i, '');
  const pair = title.split(/\s+\+\s+/);
  title = pair.length > 1 ? title : pair[0];
  return { names: pair.length > 1 ? pair : [title], sets: groups, eachSide, notes };
}

// An "or" outside round brackets.
const OR = /\s*,?\s+or\s+(?![^()]*\))/i;

/** A line whose alternates have their own sets. Alternates given none share the first exercise's. */
function readOptions(line: string): Parsed | string | null {
  const segments: Parsed[] = [];
  let waiting: string[] = [];
  for (const piece of line.split(OR)) {
    const parsed = readLine([...waiting, piece].join(' or '));
    if (typeof parsed === 'string') return readLine(line);
    if (parsed && readLine(piece)) {
      segments.push(parsed);
      waiting = [];
    } else waiting.push(piece);
  }
  const [main, ...rest] = segments;
  const loose = waiting.filter(Boolean);
  if (!main || (rest.length === 0 && loose.length === 0) || main.names.length > 1 || loose.some((n) => /\d/.test(n))) {
    return readLine(line);
  }
  const offer = (name: string, from: Parsed) => ({ name: capital(name), sets: from.sets[0], eachSide: from.eachSide });
  return {
    ...main,
    notes: [...main.notes, ...rest.flatMap((s) => s.notes)],
    offers: [
      ...rest.flatMap((s) =>
        s.names[0]
          .split(/\s*,\s*|\s+or\s+/i)
          .filter(Boolean)
          .map((n) => offer(n, s)),
      ),
      ...loose.map((n) => offer(n, main)),
    ],
  };
}

const capital = (text: string) => text.trim().replace(/^./, (c) => c.toUpperCase());

/** "until you can, do X, Y or Z", "Stage 1 option: X 2 × 7", "or X". */
const STAND_IN =
  /^(?:until you can,?\s*(?:do\s+)?|(?:[a-z]+\s+\d+\s+)?(?:option|alternative|alternate|swap)\s*:\s*|or\s+)(.+)$/i;

/** The exercises a remark offers instead. None when it cannot be split cleanly, such as "A + B". */
function standIns(remark: string): { name: string; sets: ImportSet[] | null; eachSide: boolean }[] {
  const offered = remark.match(STAND_IN)?.[1];
  if (!offered || offered.includes('+')) return [];
  const pieces = offered
    .split(/\s*,\s*(?:or\s+)?|\s+or\s+/i)
    .filter(Boolean)
    .map((piece) => {
      const parsed = readLine(piece);
      if (parsed && typeof parsed !== 'string') {
        return { name: capital(parsed.names[0]), sets: parsed.sets[0], eachSide: parsed.eachSide };
      }
      return { name: capital(piece), sets: null, eachSide: false };
    });
  // A long phrase is advice, not the name of an exercise.
  return pieces.every((p) => p.name && p.name.split(/\s+/).length <= 6 && !/\d/.test(p.name)) ? pieces : [];
}

/** "Good morning, back extension or swing" is the first, with the others as alternates. */
function tidyName(raw: string): { name: string; notes: string[]; others: string[] } {
  const notes: string[] = [];
  let others: string[] = [];
  let name = capital(raw);
  if (/\s+or\s+/i.test(name)) {
    const [first, ...rest] = name.split(/\s*,\s*|\s+or\s+/i).filter(Boolean);
    name = first;
    others = rest.map(capital);
  }
  // "Floor press AMRAP" is the same lift; the sets already say how many reps.
  name = name.replace(/\s+amrap$/i, '');
  if (/\s+superset$/i.test(name)) {
    name = name.replace(/\s+superset$/i, '');
    notes.push('Listed as a superset');
  }
  return { name, notes, others };
}

const WARMUP = /^warm[\s-]?up$/i;
const BULLET = /^(?:[+\-*•]\s+|\+|\d+[.)]\s+)/;
const STAR = /[⭐★]\uFE0F?\s*/g;

type Line = { line: number; text: string };
type Section = { level: number; title: string; parents: string[]; lines: Line[] };

function exercisesFrom(
  lines: Line[],
  target: () => ImportWorkout,
  open: (name: string) => void,
  errors: ImportError[],
  inDocument: boolean,
) {
  let warmupSection = false;
  let lastLetter: string | null = null;
  for (const { line, text } of lines) {
    let rest = text.trim();
    if (!rest) {
      warmupSection = false;
      continue;
    }
    const starred = /[⭐★]/.test(rest);
    let superset = rest.startsWith('+');
    const listed = BULLET.test(rest);
    // Bullets and numbering from a pasted list.
    rest = rest.replace(BULLET, '').replace(STAR, '').trim();
    // Programmes often label pairs A1, A2: the same letter means one superset.
    const label = rest.match(/^([A-H])([1-9])(?:[.):]\s*|\s+)/i);
    if (label) rest = rest.slice(label[0].length);
    const letter = label?.[1].toUpperCase() ?? null;
    if (letter && letter === lastLetter) superset = true;

    let warmup = warmupSection;
    const prefixed = rest.match(/^warm[\s-]?up\s*[:-]\s*(.+)$/i);
    if (prefixed) {
      warmup = true;
      rest = prefixed[1];
    }

    let parsed = readOptions(rest);
    if (parsed === null) {
      const heading = inDocument ? null : (rest.match(/^([^[\]]+):$/) ?? null);
      if (heading) {
        if (WARMUP.test(heading[1].trim())) warmupSection = true;
        else {
          warmupSection = false;
          lastLetter = null;
          open(heading[1].trim());
        }
        continue;
      }
      // A starred add-on has no fixed sets: keep it as one open set with its remark.
      if (starred) {
        const notes: string[] = [];
        const name = rest.replace(/\(([^()]*)\)/g, (_, inner: string) => (notes.push(inner.trim()), '')).trim();
        parsed = { names: [name], sets: [[{ repsMin: null, repsMax: null, seconds: null }]], eachSide: false, notes };
      } else {
        // Prose inside a document's workout section is not a mistake.
        if (!inDocument || listed) {
          errors.push({ line, text: text.trim(), reason: 'Expected a name followed by sets and reps, like 3x8.' });
        }
        continue;
      }
    }
    if (typeof parsed === 'string') {
      errors.push({ line, text: text.trim(), reason: parsed });
      continue;
    }
    if (parsed.names.some((n) => !n.trim())) {
      errors.push({ line, text: text.trim(), reason: 'The exercise name is missing.' });
      continue;
    }
    lastLetter = letter;
    parsed.names.forEach((raw, i) => {
      const { name, notes, others } = tidyName(raw);
      const sets = parsed.sets[i] ?? parsed.sets[0];
      // A remark after a pair could belong to either, so it offers no stand-in.
      const offered = parsed.names.length === 1 ? parsed.notes.flatMap(standIns) : [];
      const alternates = [
        ...others.map((other) => ({ name: other, sets, eachSide: parsed.eachSide })),
        ...offered.map((o) => ({
          name: o.name,
          sets: o.sets ?? sets,
          eachSide: o.sets ? o.eachSide : parsed.eachSide,
        })),
        ...(parsed.offers ?? []),
      ];
      const amrap = sets.find((s) => !!s.repsMin && s.repsMax == null);
      target().items.push({
        key: `${line}.${i}`,
        name,
        warmup,
        superset: !warmup && (i > 0 || superset),
        eachSide: parsed.eachSide,
        sets,
        alternates,
        note: [
          starred ? '⭐ Optional' : '',
          ...notes,
          ...(i === 0 ? parsed.notes : []),
          amrap ? `${amrap.repsMin}+ means as many reps as you can` : '',
        ]
          .filter(Boolean)
          .join('. '),
      });
    });
  }
}

/** A heading's name without its bracketed remark, and the remark. */
function splitTitle(title: string): { name: string; focus: string } {
  const remark = title.match(/\(([^()]*)\)/)?.[1] ?? '';
  return { name: title.replace(/\s*\([^()]*\)/g, '').trim(), focus: remark };
}

const weekOfTitle = (titles: string[]): WeekLetter | null => {
  for (const title of [...titles].reverse()) {
    const found = title.match(/\bweek\s+([ab])\b/i);
    if (found) return found[1].toUpperCase() as WeekLetter;
  }
  return null;
};

/** A document with headings: each section that is mostly exercises becomes a workout, the rest is left out. */
function parseDocument(lines: Line[]): ImportResult {
  const sections: Section[] = [{ level: 0, title: '', parents: [], lines: [] }];
  const trail: { level: number; title: string }[] = [];
  for (const entry of lines) {
    const heading = entry.text.trim().match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (!heading) {
      sections[sections.length - 1].lines.push(entry);
      continue;
    }
    const level = heading[1].length;
    while (trail.length && trail[trail.length - 1].level >= level) trail.pop();
    const title = heading[2].replace(/:$/, '');
    sections.push({ level, title, parents: trail.map((t) => t.title), lines: [] });
    trail.push({ level, title });
  }

  const result: ImportResult = { workouts: [], errors: [], skipped: [] };
  for (const section of sections) {
    const written = section.lines.filter((l) => l.text.trim());
    const listed = written.filter((l) => BULLET.test(l.text.trim()));
    const candidates = listed.length ? listed : written;
    const usable = candidates.filter((l) => {
      const rest = l.text.trim().replace(BULLET, '').replace(STAR, '');
      const parsed = readLine(rest);
      // The sets must come straight after the name, not somewhere in a sentence.
      return (
        parsed !== null &&
        typeof parsed !== 'string' &&
        parsed.names.every((n) => n.length > 0 && n.length <= 80 && !n.includes(': '))
      );
    });
    if (usable.length === 0 || usable.length * 2 < candidates.length) {
      if (section.title && written.length) result.skipped.push(section.title);
      continue;
    }
    const own = splitTitle(section.title);
    let name = own.name.replace(/^week\s+[ab]\s*[:–-]\s*/i, '');
    const parent = section.parents[section.parents.length - 1];
    // "Easy version" says little on its own, so it takes its parent's name.
    if (parent && /\s+version$/i.test(name)) {
      const above = splitTitle(parent).name.replace(/^week\s+[ab]\s*[:–-]\s*/i, '');
      name = `${above} ${name.replace(/\s+version$/i, '').toLowerCase()}`;
    }
    const workout: ImportWorkout = {
      name: name || null,
      focus: own.focus,
      week: weekOfTitle([...section.parents, section.title]),
      items: [],
    };
    exercisesFrom(
      section.lines,
      () => workout,
      () => {},
      result.errors,
      true,
    );
    if (workout.items.length) result.workouts.push(workout);
  }
  return result;
}

export function parseWorkouts(text: string): ImportResult {
  // Markdown bold says nothing about sets.
  const lines = text.split(/\r?\n/).map((t, i) => ({ line: i + 1, text: t.replace(/\*\*|__/g, '') }));
  if (lines.some((l) => /^\s*#{2,6}\s+\S/.test(l.text))) return parseDocument(lines);

  const workouts: ImportWorkout[] = [];
  const errors: ImportError[] = [];
  let current: ImportWorkout | null = null;
  const open = (name: string | null) => {
    current = { name, focus: '', week: null, items: [] };
    workouts.push(current);
    return current;
  };
  // A single "#" is a workout's name in a short paste.
  let chunk: Line[] = [];
  const flush = () => {
    exercisesFrom(chunk, () => current ?? open(null), open, errors, false);
    chunk = [];
  };
  for (const entry of lines) {
    const heading = entry.text.trim().match(/^#\s+(.+?):?$/);
    if (heading) {
      flush();
      open(heading[1]);
    } else chunk.push(entry);
  }
  flush();
  return { workouts: workouts.filter((w) => w.items.length > 0), errors, skipped: [] };
}

const SHORT: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell' };

export function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => SHORT[w] ?? w)
    .map((w) => (w.endsWith('sses') ? w.slice(0, -2) : w.length > 2 && /[^s]s$/.test(w) ? w.slice(0, -1) : w));
}

// What it is lifted with says less about which movement it is than the other words do.
const KIT = new Set(['barbell', 'dumbbell', 'kettlebell', 'cable', 'machine', 'weighted']);
const weigh = (words: string[]) => words.reduce((sum, w) => sum + (KIT.has(w) ? 0.5 : 1), 0);

export type Match = {
  /** exact: same name. close: a likely guess to check. none: nothing suitable. */
  kind: 'exact' | 'close' | 'none';
  exercise: Exercise | null;
  suggestions: Exercise[];
};

// Everyday names the library lists differently.
const ALSO_CALLED: Record<string, string> = {
  'jump rope': 'rope jumping',
  rower: 'rowing stationary',
  treadmill: 'running treadmill',
  bike: 'bicycling stationary',
  'exercise bike': 'bicycling stationary',
  'stationary bike': 'bicycling stationary',
};

export function matchExercise(name: string, all: Exercise[]): Match {
  const words = nameWords(name).join(' ');
  const asTyped = [...new Set(nameWords(name))];
  const asListed = [...new Set(nameWords(ALSO_CALLED[words] ?? name))];
  if (asTyped.length === 0) return { kind: 'none', exercise: null, suggestions: [] };
  const scored = all.map((exercise) => {
    // Your own exercises go by the name you gave them.
    const typed = exercise.isCustom ? asTyped : asListed;
    let score = 0;
    let exact = false;
    let covered = false;
    for (const candidate of [exercise.name, ...exercise.aliases]) {
      const words = new Set(nameWords(candidate));
      const shared = typed.filter((w) => words.has(w));
      const common = shared.length;
      const dice = (2 * weigh(shared)) / (weigh(typed) + weigh([...words]));
      if (common === typed.length && common === words.size) exact = true;
      if (common === typed.length) covered = true;
      score = Math.max(score, dice);
    }
    // Ties go to your own exercises, then to the ones with written cues, which are the common lifts.
    const rank = score + (covered ? 0.2 : 0) + (exercise.isCustom || exercise.cues ? 0.05 : 0);
    return { exercise, exact, covered, score, rank };
  });
  const best = scored
    .filter((s) => s.exact || s.score >= 0.4)
    .sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) ||
        b.rank - a.rank ||
        Number(b.exercise.isCustom) - Number(a.exercise.isCustom) ||
        a.exercise.name.localeCompare(b.exercise.name),
    )
    .slice(0, 5);
  const suggestions = best.map((s) => s.exercise);
  const top = best[0];
  if (top?.exact) return { kind: 'exact', exercise: top.exercise, suggestions };
  if (top && ((top.covered && top.score >= 0.5) || top.score >= 0.75)) {
    return { kind: 'close', exercise: top.exercise, suggestions };
  }
  return { kind: 'none', exercise: null, suggestions };
}

/** An exercise of your own, for a name the library does not have. */
export function customExercise(item: Pick<ImportItem, 'name' | 'sets'>, newId: NewId): Exercise {
  return {
    id: newId(),
    name: item.name.replace(/^./, (c) => c.toUpperCase()),
    aliases: [],
    primaryMuscles: [],
    secondaryMuscles: [],
    equipment: 'other',
    mechanic: null,
    movementPattern: 'other',
    metricType:
      item.sets.length > 0 && item.sets.every((s) => s.seconds != null && !s.repsMin) ? 'duration' : 'weight_reps',
    cues: null,
    instructions: '',
    pinnedNote: '',
    defaultRestSeconds: null,
    weightStep: null,
    unitOverride: null,
    trackRecords: true,
    isCustom: true,
    sourceId: null,
  };
}

export function buildWorkout(
  name: string,
  items: ImportItem[],
  exerciseFor: (item: Pick<ImportItem, 'name' | 'sets'>) => Exercise,
  newId: NewId,
  sortOrder: number,
  focus = '',
): Workout {
  const groups: WorkoutGroup[] = [];
  const warmup: WorkoutExercise[] = [];
  let last: WorkoutGroup | null = null;
  for (const item of items) {
    const exercise = exerciseFor(item);
    const others = item.alternates.map((a) => ({ ...a, exercise: exerciseFor(a) }));
    const alternates = others
      // Two names can match one exercise in the library.
      .filter((a, i) => a.exercise.id !== exercise.id && others.findIndex((b) => b.exercise.id === a.exercise.id) === i)
      .map((a) => ({
        exerciseId: a.exercise.id,
        eachSide: a.eachSide,
        modifiers: [],
        sets: a.sets.map((s) => {
          const { id: _, ...set } = newSet(newId, s);
          return set;
        }),
      }));
    const built: WorkoutExercise = {
      id: newId(),
      exerciseId: exercise.id,
      modifiers: [],
      eachSide: item.eachSide,
      restSeconds: exercise.defaultRestSeconds,
      note: item.note,
      sets: item.sets.map((s) => newSet(newId, { ...s, setType: item.warmup ? 'warmup' : 'working' })),
      ...(alternates.length ? { alternates } : {}),
    };
    if (item.warmup) {
      warmup.push(built);
    } else if (item.superset && last) {
      last.kind = 'superset';
      last.exercises.push(built);
    } else {
      last = { id: newId(), kind: 'single', colourIndex: 0, exercises: [built] };
      groups.push(last);
    }
  }
  if (warmup.length) groups.unshift({ id: newId(), kind: 'warmup', colourIndex: 0, exercises: warmup });
  return tidy({ ...emptyWorkout(newId, name, sortOrder), focus }, groups);
}
