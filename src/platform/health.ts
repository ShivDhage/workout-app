import type { Health } from './health.types';

const nothing = async () => {};
export const health: Health = {
  available: false,
  connect: async () => 'Apple Health is only on iPhone.',
  weights: async () => [],
  sleep: async () => [],
  restingRate: async () => null,
  heartRates: async () => [],
  saveWeight: nothing,
  saveWorkout: nothing,
};
