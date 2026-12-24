// GPS readings for runs and rides. The installed app keeps recording with the screen locked. Expo Go cannot, so
// there it records while the app is open.
import * as Location from 'expo-location';

export type Fix = { lat: number; lon: number; at: number; alt: number | null; accuracy: number | null };
export type TrackStart = { ok: true; background: boolean } | { ok: false; why: string };

const TASK = 'activity-route';
let listener: ((fix: Fix) => void) | null = null;
let watch: Location.LocationSubscription | null = null;

const send = ({ coords, timestamp }: Location.LocationObject) =>
  listener?.({
    lat: coords.latitude,
    lon: coords.longitude,
    at: timestamp,
    alt: coords.altitude,
    accuracy: coords.accuracy,
  });

export async function startTracking(onFix: (fix: Fix) => void): Promise<TrackStart> {
  const allowed = await Location.requestForegroundPermissionsAsync();
  if (!allowed.granted) return { ok: false, why: 'Allow location in Settings to measure distance.' };
  await stopTracking();
  listener = onFix;
  const options: Location.LocationOptions = {
    accuracy: Location.Accuracy.BestForNavigation,
    distanceInterval: 5,
    timeInterval: 2000,
  };
  try {
    const TaskManager = await import('expo-task-manager');
    if (!TaskManager.isTaskDefined(TASK))
      TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data }) =>
        data?.locations.forEach(send),
      );
    await Location.startLocationUpdatesAsync(TASK, {
      ...options,
      activityType: Location.ActivityType.Fitness,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: { notificationTitle: 'Recording your activity', notificationBody: 'Tap to open it.' },
    });
    return { ok: true, background: true };
  } catch {}
  try {
    watch = await Location.watchPositionAsync(options, send);
    return { ok: true, background: false };
  } catch {
    listener = null;
    return { ok: false, why: 'Location is turned off on this phone.' };
  }
}

export async function stopTracking() {
  listener = null;
  watch?.remove();
  watch = null;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
  } catch {}
}
