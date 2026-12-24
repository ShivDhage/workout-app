// Apple Health. Its native part is missing from Expo Go, so the package is only loaded in the installed app.
import { isRunningInExpoGo } from 'expo';

import type { Health, HealthWorkout } from './health.types';

const load = () => import('@kingstinct/react-native-healthkit');
type Kit = Awaited<ReturnType<typeof load>>;

/** Marks what this app saved, so it is not read back as something new. */
const MARK = 'WorkoutAppEntry';
const WEIGHT = 'HKQuantityTypeIdentifierBodyMass';
const PULSE = 'HKQuantityTypeIdentifierHeartRate';
const RESTING = 'HKQuantityTypeIdentifierRestingHeartRate';
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';
const DISTANCE = 'HKQuantityTypeIdentifierDistanceWalkingRunning' as const;
const RIDE = 'HKQuantityTypeIdentifierDistanceCycling' as const;
const ENERGY = 'HKQuantityTypeIdentifierActiveEnergyBurned' as const;
const WORKOUT = 'HKWorkoutTypeIdentifier';

const workoutType = (kit: Kit, kind: HealthWorkout['kind']) => {
  const t = kit.WorkoutActivityType;
  return {
    strength: t.traditionalStrengthTraining,
    run: t.running,
    walk: t.walking,
    ride: t.cycling,
    hike: t.hiking,
    treadmill: t.running,
    bike: t.cycling,
    rower: t.rowing,
    elliptical: t.elliptical,
    stairs: t.stairClimbing,
    jump_rope: t.jumpRope,
    other: t.mixedCardio,
  }[kind];
};

export const health: Health = {
  available: !isRunningInExpoGo(),
  async connect() {
    try {
      const kit = await load();
      if (!kit.isHealthDataAvailable()) return 'Apple Health is not on this device.';
      await kit.requestAuthorization({
        toShare: [WORKOUT, WEIGHT, DISTANCE, RIDE, ENERGY],
        toRead: [WEIGHT, PULSE, RESTING, SLEEP],
      });
      return null;
    } catch (error) {
      console.warn('Apple Health refused', error);
      return 'Apple Health did not allow it. This happens when the app was signed without Health access.';
    }
  },
  async weights(since) {
    const kit = await load();
    const found = await kit.queryQuantitySamples(WEIGHT, {
      unit: 'kg',
      limit: 0,
      ascending: true,
      filter: { date: { startDate: since } },
    });
    return found
      .filter((s) => !(MARK in s.metadata))
      .map((s) => ({ id: s.uuid.toLowerCase(), at: s.startDate, kg: s.quantity }));
  },
  async sleep(since) {
    const kit = await load();
    const found = await kit.queryCategorySamples(SLEEP, { limit: 0, filter: { date: { startDate: since } } });
    const { inBed, awake } = kit.CategoryValueSleepAnalysis;
    return found
      .filter((s) => s.value !== inBed && s.value !== awake)
      .map((s) => ({ start: s.startDate.getTime(), end: s.endDate.getTime() }));
  },
  async restingRate(since) {
    const kit = await load();
    const [last] = await kit.queryQuantitySamples(RESTING, {
      unit: 'count/min',
      limit: 1,
      ascending: false,
      filter: { date: { startDate: since } },
    });
    return last ? Math.round(last.quantity) : null;
  },
  async heartRates(from, to) {
    const kit = await load();
    const found = await kit.queryQuantitySamples(PULSE, {
      unit: 'count/min',
      limit: 0,
      filter: { date: { startDate: from, endDate: to } },
    });
    return found.map((s) => s.quantity);
  },
  async saveWeight(id, kg, at) {
    const kit = await load();
    await kit.saveQuantitySample(WEIGHT, 'kg', kg, at, at, { [MARK]: id });
  },
  async saveWorkout(w) {
    const kit = await load();
    const span = { startDate: w.startedAt, endDate: w.endedAt };
    await kit.saveWorkoutSample(
      workoutType(kit, w.kind),
      [
        ...(w.metres && ['run', 'walk', 'hike', 'treadmill', 'ride', 'bike'].includes(w.kind)
          ? [
              {
                ...span,
                quantityType: w.kind === 'ride' || w.kind === 'bike' ? RIDE : DISTANCE,
                quantity: w.metres,
                unit: 'm',
              },
            ]
          : []),
        ...(w.kcal ? [{ ...span, quantityType: ENERGY, quantity: w.kcal, unit: 'kcal' }] : []),
      ],
      w.startedAt,
      w.endedAt,
      undefined,
      { [MARK]: w.id },
    );
  },
};
