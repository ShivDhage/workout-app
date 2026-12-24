// Runs, rides, walks and cardio machines: distance from GPS points, pace, splits and climb.
import type { Activity, ActivityKind, MachineDetails, RoutePoint } from './diary';
import type { WeightUnit } from './types';

export const ACTIVITY_NAMES: Record<ActivityKind, string> = {
  run: 'Run',
  walk: 'Walk',
  ride: 'Ride',
  hike: 'Hike',
  treadmill: 'Treadmill',
  bike: 'Exercise bike',
  rower: 'Rower',
  elliptical: 'Elliptical',
  stairs: 'Stair climber',
  jump_rope: 'Jump rope',
  other: 'Other cardio',
};
export const OUTDOOR: ActivityKind[] = ['run', 'walk', 'ride', 'hike'];
export const MACHINES: ActivityKind[] = ['treadmill', 'bike', 'rower', 'elliptical', 'stairs', 'jump_rope', 'other'];

export const DETAIL_NAMES: Record<keyof MachineDetails, string> = {
  incline: 'Incline (%)',
  level: 'Level',
  cadence: 'Cadence (rpm)',
  spm: 'Strokes a minute',
  watts: 'Average watts',
};
/** What each machine shows on its display. */
export const DETAILS: Partial<Record<ActivityKind, (keyof MachineDetails)[]>> = {
  treadmill: ['incline'],
  bike: ['level', 'cadence', 'watts'],
  rower: ['level', 'spm', 'watts'],
  elliptical: ['level', 'incline', 'cadence'],
  stairs: ['level'],
};

export type DistanceUnit = 'mi' | 'km';
const METRES = { mi: 1609.344, km: 1000 };
export const distanceUnit = (unit: WeightUnit): DistanceUnit => (unit === 'lb' ? 'mi' : 'km');
export const toMetres = (value: number, unit: DistanceUnit) => value * METRES[unit];
export const fromMetres = (metres: number, unit: DistanceUnit) => metres / METRES[unit];
export const formatDistance = (metres: number, unit: DistanceUnit) => `${fromMetres(metres, unit).toFixed(2)} ${unit}`;
export const formatClimb = (metres: number, unit: DistanceUnit) =>
  unit === 'mi' ? `${Math.round(metres * 3.28084)} ft` : `${Math.round(metres)} m`;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;
/** Minutes per mile or km, or speed for rides. Null until there is enough distance to mean anything. */
export function formatPace(
  kind: ActivityKind,
  seconds: number,
  metres: number | null,
  unit: DistanceUnit,
): string | null {
  if (!metres || metres < 50 || seconds <= 0) return null;
  const distance = fromMetres(metres, unit);
  if (kind === 'ride' || kind === 'bike')
    return `${(distance / (seconds / 3600)).toFixed(1)} ${unit === 'mi' ? 'mph' : 'km/h'}`;
  return `${clock(Math.round(seconds / distance))} /${unit}`;
}

export function metresBetween(a: RoutePoint, b: RoutePoint): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

const MAX_SPEED: Partial<Record<ActivityKind, number>> = { run: 12, walk: 5, hike: 5, ride: 30 };

/** Adds a reading unless it is jitter or an impossible jump. */
export function addPoint(
  route: RoutePoint[],
  point: RoutePoint,
  accuracy: number | null,
  kind: ActivityKind,
): RoutePoint[] {
  if (accuracy != null && accuracy > 35) return route;
  const last = route.at(-1);
  if (!last || point.gap) return [...route, point];
  const seconds = (point.at - last.at) / 1000;
  if (seconds <= 0) return route;
  const metres = metresBetween(last, point);
  if (metres < Math.max(4, (accuracy ?? 0) / 3) || metres / seconds > (MAX_SPEED[kind] ?? 30)) return route;
  return [...route, point];
}

/** A point marked `gap` starts a new stretch after a pause, so the jump to it does not count. */
export const routeMetres = (route: RoutePoint[]) =>
  route.reduce((sum, p, i) => (i === 0 || p.gap ? sum : sum + metresBetween(route[i - 1], p)), 0);

/** Phone altitude wanders by a few metres, so only rises of 5 m or more count. */
export function routeClimb(route: RoutePoint[]): number | null {
  const heights = route.flatMap((p) => (p.alt == null ? [] : [p.alt]));
  if (heights.length < 2) return null;
  let climb = 0;
  let low = heights[0];
  for (const h of heights) {
    if (h < low) low = h;
    else if (h - low >= 5) {
      climb += h - low;
      low = h;
    }
  }
  return climb;
}

export type Split = { label: string; seconds: number };
/** Moving time for each full mile or km, and for the part left over. */
export function splits(route: RoutePoint[], unit: DistanceUnit): Split[] {
  const out: Split[] = [];
  let metres = 0;
  let seconds = 0;
  for (let i = 1; i < route.length; i++) {
    if (route[i].gap) continue;
    let step = metresBetween(route[i - 1], route[i]);
    let time = (route[i].at - route[i - 1].at) / 1000;
    while (metres + step >= METRES[unit]) {
      const part = (METRES[unit] - metres) / step;
      out.push({ label: String(out.length + 1), seconds: Math.round(seconds + time * part) });
      step *= 1 - part;
      time *= 1 - part;
      metres = 0;
      seconds = 0;
    }
    metres += step;
    seconds += time;
  }
  if (metres > METRES[unit] * 0.05)
    out.push({ label: fromMetres(metres, unit).toFixed(2), seconds: Math.round(seconds) });
  return out;
}

/** Fits the route in a box, north up. Each stretch is its own SVG path. */
export function routePaths(route: RoutePoint[], width: number, height: number, pad = 16) {
  if (route.length < 2) return null;
  const squash = Math.cos((route[0].lat * Math.PI) / 180);
  const xs = route.map((p) => p.lon * squash);
  const ys = route.map((p) => -p.lat);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const size = Math.min((width - 2 * pad) / (x1 - x0 || 1e-9), (height - 2 * pad) / (y1 - y0 || 1e-9), 1e7);
  const at = (i: number) => ({
    x: Math.round((width / 2 + (xs[i] - (x0 + x1) / 2) * size) * 10) / 10,
    y: Math.round((height / 2 + (ys[i] - (y0 + y1) / 2) * size) * 10) / 10,
  });
  const paths: string[] = [];
  route.forEach((p, i) => {
    const { x, y } = at(i);
    if (i === 0 || p.gap) paths.push(`M${x} ${y}`);
    else paths[paths.length - 1] += `L${x} ${y}`;
  });
  return { paths, start: at(0), end: at(route.length - 1) };
}

export const activitySummary = (a: Activity, unit: DistanceUnit) =>
  [
    `${Math.round(a.seconds / 60)} min`,
    a.distanceM ? formatDistance(a.distanceM, unit) : null,
    formatPace(a.kind, a.seconds, a.distanceM, unit),
  ]
    .filter(Boolean)
    .join(' · ');
