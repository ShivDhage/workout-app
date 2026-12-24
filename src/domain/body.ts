import { addDays, type DateKey } from './dates';
import type { BodyMetric, MetricKind } from './diary';
import type { WeightUnit } from './types';
import { fromKg, toKg } from './units';

export const METRIC_NAMES: Record<MetricKind, string> = {
  weight: 'Weight',
  body_fat: 'Body fat',
  waist: 'Waist',
  chest: 'Chest',
  shoulders: 'Shoulders',
  hips: 'Hips',
  neck: 'Neck',
  left_arm: 'Left arm',
  right_arm: 'Right arm',
  left_thigh: 'Left thigh',
  right_thigh: 'Right thigh',
  left_calf: 'Left calf',
  right_calf: 'Right calf',
};

/** Tape measurements follow the weight unit: inches with pounds, centimetres with kilos. */
export function metricUnit(kind: MetricKind, unit: WeightUnit): BodyMetric['unit'] {
  if (kind === 'weight') return unit;
  if (kind === 'body_fat') return '%';
  return unit === 'lb' ? 'in' : 'cm';
}

export function toBase(value: number, unit: BodyMetric['unit']): number {
  if (unit === 'lb' || unit === 'kg') return toKg(value, unit);
  return unit === 'in' ? value * 2.54 : value;
}

export function fromBase(base: number, unit: BodyMetric['unit']): number {
  if (unit === 'lb' || unit === 'kg') return fromKg(base, unit);
  return unit === 'in' ? base / 2.54 : base;
}

type Reading = { date: DateKey; value: number };

/** One reading a day, the last one logged, oldest first. */
export function readings(metrics: BodyMetric[], kind: MetricKind, unit: BodyMetric['unit']): Reading[] {
  const byDay = new Map<DateKey, number>();
  // A reading in the shown unit is used as typed, so it never comes back a decimal off.
  for (const m of metrics)
    if (m.kind === kind) byDay.set(m.localDate, m.unit === unit ? m.value : fromBase(m.base, unit));
  return [...byDay].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Smooths out water and meals: each day moves the line a tenth of the way to the reading.
 * Days without a reading let the next one count for more.
 */
export function smooth(points: Reading[], daily = 0.1): Reading[] {
  let value = points[0]?.value ?? 0;
  let before = points[0]?.date;
  return points.map((p) => {
    const days = Math.max(1, (Date.parse(p.date) - Date.parse(before!)) / 86_400_000);
    value += (p.value - value) * (1 - (1 - daily) ** days);
    before = p.date;
    return { date: p.date, value };
  });
}

/** Change per week over the last four weeks of the smoothed line. Null without a week of data. */
export function weeklyChange(smoothed: Reading[]): number | null {
  const last = smoothed.at(-1);
  if (!last) return null;
  const first = smoothed.find((p) => p.date >= addDays(last.date, -28))!;
  const days = (Date.parse(last.date) - Date.parse(first.date)) / 86_400_000;
  return days < 7 ? null : ((last.value - first.value) / days) * 7;
}
