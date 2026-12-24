/** Average, highest, and how many readings the average is made of. */
export type Heart = { average: number; max: number; readings: number };

/** A Bluetooth heart rate measurement in base64. The first bit says if the rate takes one byte or two. */
export function parseHeartRate(base64: string): number | null {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  if (bytes.length < 2) return null;
  const bpm = bytes[0] & 1 ? (bytes.length < 3 ? 0 : bytes[1] | (bytes[2] << 8)) : bytes[1];
  // A strap that is not on skin reports zero.
  return bpm >= 25 && bpm <= 250 ? bpm : null;
}

export function addReading(heart: Heart | null, bpm: number): Heart {
  const readings = (heart?.readings ?? 0) + 1;
  const average = heart ? heart.average + (bpm - heart.average) / readings : bpm;
  return { average, max: Math.max(heart?.max ?? 0, bpm), readings };
}

export const summariseHeart = (rates: number[]): Heart | null =>
  rates.reduce<Heart | null>((heart, bpm) => addReading(heart, bpm), null);

/** Hours asleep, counting time that two devices both recorded once. */
export function hoursAsleep(spans: { start: number; end: number }[]): number {
  let total = 0;
  let until = 0;
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    if (s.end <= until) continue;
    total += s.end - Math.max(s.start, until);
    until = s.end;
  }
  return total / 3_600_000;
}
