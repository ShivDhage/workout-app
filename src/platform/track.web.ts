// The browser preview walks a made-up loop, so the screen can be checked without going outside.
import type { Fix, TrackStart } from './track';

let timer: ReturnType<typeof setInterval> | undefined;
let step = 0;

export async function startTracking(onFix: (fix: Fix) => void): Promise<TrackStart> {
  await stopTracking();
  timer = setInterval(() => {
    step++;
    const angle = step / 12;
    onFix({
      lat: 40 + 0.0006 * Math.sin(angle),
      lon: -74 + 0.001 * Math.cos(angle) + step * 0.00001,
      at: Date.now(),
      alt: 20 + 10 * Math.sin(angle),
      accuracy: 5,
    });
  }, 1000);
  return { ok: true, background: false };
}

export async function stopTracking() {
  clearInterval(timer);
}
