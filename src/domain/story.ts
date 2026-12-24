// Layout of the story image on a 1080 × 1920 canvas. All sizes are output pixels.
import { summariseSets } from './summary';
import { formatNumber } from './units';
import type { Session } from './session';
import type { Exercise, GroupKind, WeightUnit, Workout } from './types';

export const STORY = { width: 1080, height: 1920, safe: 250, cardWidth: 920, minText: 26 } as const;
/** The title band at the top of the card. */
export const HEADER = 236;
/** Room for the handle under the list. */
export const FOOTER = 72;
export const CARD_PAD = 20;
export const PANEL_PAD = 8;
export const GROUP_GAP = 10;
export const MAX_CARD_HEIGHT = STORY.height - STORY.safe * 2;

export const DENSITIES = [
  { row: 82, icon: 48, name: 36, detail: 44 },
  { row: 66, icon: 40, name: 31, detail: 37 },
] as const;
export type Density = (typeof DENSITIES)[number];

export type StoryRow = {
  groupKey: string;
  kind: GroupKind;
  colourIndex: number;
  title: string;
  detail: string;
  weight: string;
  done: boolean;
};
/** The height of the "Superset" label above a superset's rows. */
export const LABEL = 34;

/** One block on the card: rows joined by a rail in one colour. `colourIndex` is null for the warm up. */
export type StoryGroup = { key: string; superset: boolean; colourIndex: number | null; rows: StoryRow[] };
export type StoryLayout = { density: Density; pages: StoryGroup[][] };

function weightText(sets: { weight: number | null; unit: WeightUnit | null }[]): string {
  const used = sets.filter((s) => s.weight != null && s.weight > 0);
  if (used.length === 0) return '';
  const values = used.map((s) => s.weight!);
  const low = Math.min(...values);
  const high = Math.max(...values);
  return `${low === high ? formatNumber(low) : `${formatNumber(low)}–${formatNumber(high)}`} ${used[0].unit ?? ''}`.trim();
}

function row(
  group: { key: string; kind: GroupKind; colourIndex: number },
  name: string,
  sets: string,
  alone: boolean,
  weight: string,
  done: boolean,
): StoryRow {
  const warm = group.kind === 'warmup' && alone;
  return {
    groupKey: group.key,
    kind: group.kind,
    colourIndex: group.colourIndex,
    title: warm ? 'Warm up' : name,
    detail: warm ? [name, sets].filter(Boolean).join(', ') : sets,
    weight,
    done,
  };
}

export function rowsFromWorkout(workout: Workout, exercises: Map<string, Exercise>): StoryRow[] {
  return workout.groups.flatMap((g) =>
    g.exercises.map((item) =>
      row(
        { key: g.id, kind: g.kind, colourIndex: g.colourIndex },
        [exercises.get(item.exerciseId)?.name ?? 'Exercise', ...item.modifiers].join(', '),
        summariseSets(item),
        g.exercises.length === 1,
        weightText(item.sets.map((s) => ({ weight: s.weight, unit: s.weightUnit }))),
        false,
      ),
    ),
  );
}

/** Ticked sets describe an exercise once it has any; before that, all its sets do. */
export function rowsFromSession(session: Session): StoryRow[] {
  return session.exercises
    .filter((e) => e.status !== 'skipped')
    .map((e) => {
      const ticked = e.sets.filter((s) => s.completedAt);
      const sets = ticked.length ? ticked : e.sets;
      const summary = summariseSets({
        eachSide: e.plan?.eachSide ?? false,
        sets: sets.map((s) => ({
          id: s.id,
          setType: s.setType,
          repsMin: s.reps,
          repsMax: s.reps,
          weight: s.weight,
          weightUnit: s.unit,
          seconds: s.seconds,
        })),
      });
      const alone = session.exercises.filter((x) => x.group.key === e.group.key).length === 1;
      return row(e.group, e.name, summary, alone, weightText(sets), ticked.length > 0);
    });
}

/** Splits a run into pieces of two or three, so nothing is left on its own unless it is the only one. */
function inThrees<T>(run: T[]): T[][] {
  const count = Math.ceil(run.length / 3);
  const pieces: T[][] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    const size = Math.ceil((run.length - at) / (count - i));
    pieces.push(run.slice(at, at + size));
    at += size;
  }
  return pieces;
}

/** Supersets keep their own block. Lone exercises are gathered into blocks of about three. */
function toGroups(rows: StoryRow[]): StoryGroup[] {
  const size = new Map<string, number>();
  for (const r of rows) size.set(r.groupKey, (size.get(r.groupKey) ?? 0) + 1);
  const groups: StoryGroup[] = [];
  let colour = 0;
  let run: StoryRow[] = [];
  const add = (key: string, superset: boolean, block: StoryRow[]) =>
    groups.push({ key, superset, colourIndex: block[0].kind === 'warmup' ? null : colour++, rows: block });
  const flush = () => {
    for (const piece of inThrees(run)) add(`${piece[0].groupKey}-run`, false, piece);
    run = [];
  };
  for (let i = 0; i < rows.length;) {
    const r = rows[i];
    const length = size.get(r.groupKey)!;
    if (length === 1 && r.kind !== 'warmup') {
      run.push(r);
      i += 1;
      continue;
    }
    flush();
    add(r.groupKey, length > 1 && r.kind !== 'warmup', rows.slice(i, i + length));
    i += length;
  }
  flush();
  return groups;
}

export function cardHeight(groups: StoryGroup[], density: Density, footer = true): number {
  const rows = groups.reduce((n, g) => n + g.rows.length, 0);
  const labels = groups.filter((g) => g.superset).length * LABEL;
  const list = rows * density.row + labels + groups.length * PANEL_PAD * 2 + Math.max(0, groups.length - 1) * GROUP_GAP;
  return HEADER + CARD_PAD * 2 + list + (footer ? FOOTER : 0);
}

/** Comfortable rows, then tighter rows, then more pages. A group is split only if it does not fit a page. */
export function layoutStory(rows: StoryRow[]): StoryLayout {
  const groups = toGroups(rows);
  for (const density of DENSITIES) {
    if (cardHeight(groups, density) <= MAX_CARD_HEIGHT) return { density, pages: [groups] };
  }
  const density = DENSITIES[DENSITIES.length - 1];
  const pages: StoryGroup[][] = [[]];
  for (const group of groups) {
    let rest = group.rows;
    while (rest.length > 0) {
      const page = pages[pages.length - 1];
      const whole = { ...group, rows: rest };
      if (cardHeight([...page, whole], density) <= MAX_CARD_HEIGHT) {
        page.push(whole);
        break;
      }
      // Move a group that fits on its own page to the next one.
      if (page.length > 0 && cardHeight([whole], density) <= MAX_CARD_HEIGHT) {
        pages.push([]);
        continue;
      }
      let take = rest.length - 1;
      while (take > 0 && cardHeight([...page, { ...group, rows: rest.slice(0, take) }], density) > MAX_CARD_HEIGHT)
        take -= 1;
      if (take > 0) {
        page.push({ ...group, rows: rest.slice(0, take) });
        rest = rest.slice(take);
      }
      pages.push([]);
    }
  }
  return { density, pages: pages.filter((p) => p.length > 0) };
}

/** Reads width and height from the first 24 bytes of a PNG. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return null;
  const read = (at: number) => ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
  return { width: read(16), height: read(20) };
}
