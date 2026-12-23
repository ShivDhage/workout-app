import type { WeightUnit } from './types';

export const KG_PER_LB = 0.45359237;

export const toKg = (value: number, unit: WeightUnit) => (unit === 'kg' ? value : value * KG_PER_LB);

/** For totals and records only. Numbers the user typed are shown as typed. */
export const fromKg = (kg: number, unit: WeightUnit) => (unit === 'kg' ? kg : kg / KG_PER_LB);

export const defaultStep = (unit: WeightUnit) => (unit === 'kg' ? 2.5 : 5);

export const formatNumber = (value: number) => String(Math.round(value * 100) / 100);
