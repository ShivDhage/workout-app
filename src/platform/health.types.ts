import type { ActivityKind } from '@/domain/diary';

export type HealthWorkout = {
  id: string;
  kind: ActivityKind | 'strength';
  startedAt: Date;
  endedAt: Date;
  metres?: number | null;
  kcal?: number | null;
};
export type Span = { start: number; end: number };
export type Health = {
  available: boolean;
  /** Asks for access. Returns what went wrong, or null. */
  connect(): Promise<string | null>;
  /** Weights that other apps and scales saved. */
  weights(since: Date): Promise<{ id: string; at: Date; kg: number }[]>;
  /** Times asleep since then. Different devices can overlap. */
  sleep(since: Date): Promise<Span[]>;
  restingRate(since: Date): Promise<number | null>;
  heartRates(from: Date, to: Date): Promise<number[]>;
  saveWeight(id: string, kg: number, at: Date): Promise<void>;
  saveWorkout(workout: HealthWorkout): Promise<void>;
};
