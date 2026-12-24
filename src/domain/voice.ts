// Turns a spoken set into numbers: "135 for 8", "sixty kilos times five RPE 9", "12 reps", "45 seconds".
import type { WeightUnit } from './types';

const ONES =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** Replaces number words with digits. "one thirty five" and "one hundred thirty five" both give 135. */
export function wordsToDigits(text: string): string {
  const out: string[] = [];
  let value: number | null = null;
  const flush = () => {
    if (value != null) out.push(String(value));
    value = null;
  };
  for (const word of text.toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(Boolean)) {
    const one = ONES.indexOf(word);
    const ten = TENS.indexOf(word);
    if (word === 'hundred' && value != null) value *= 100;
    else if (word === 'and' && value != null && value >= 100) continue;
    else if (ten > 0) {
      if (value == null) value = ten * 10;
      else if (value % 100 === 0) value += ten * 10;
      else if (value < 10) value = value * 100 + ten * 10;
      else {
        flush();
        value = ten * 10;
      }
    } else if (one >= 0) {
      if (value == null) value = one;
      else if (one < 10 && one > 0 && value % 10 === 0 && value > 0) value += one;
      else if (one >= 10 && (value % 100 === 0 || value < 10)) value = value < 10 ? value * 100 + one : value + one;
      else {
        flush();
        value = one;
      }
    } else {
      flush();
      out.push(word);
    }
  }
  flush();
  return out
    .join(' ')
    .replace(/(\d+) point (\d+)/g, '$1.$2')
    .replace(/(\d+) and a half/g, '$1.5');
}

export type SpokenSet = {
  weight?: number;
  unit?: WeightUnit;
  reps?: number;
  seconds?: number;
  rpe?: number;
};

export function parseSpokenSet(spoken: string): SpokenSet | null {
  let text = wordsToDigits(spoken).replace(/,/g, '');
  const out: SpokenSet = {};
  const take = (pattern: RegExp) => {
    const match = text.match(pattern);
    if (match) text = text.replace(match[0], ' ');
    return match;
  };
  const N = '(\\d+(?:\\.\\d+)?)';
  const rpe = take(new RegExp(`(?:\\br\\.?\\s?p\\.?\\s?e\\.?|\\beffort)\\s*(?:of\\s*)?${N}`));
  if (rpe && Number(rpe[1]) >= 1 && Number(rpe[1]) <= 10) out.rpe = Number(rpe[1]);
  const inReserve = take(new RegExp(`${N}\\s*(?:reps?\\s*)?(?:in reserve|in the tank|left)`));
  if (inReserve && Number(inReserve[1]) <= 9) out.rpe = 10 - Number(inReserve[1]);
  const minutes = take(new RegExp(`${N}\\s*(?:minutes?|mins?)\\b`));
  const seconds = take(new RegExp(`${N}\\s*(?:seconds?|secs?)\\b`));
  if (minutes || seconds) out.seconds = Math.round(Number(minutes?.[1] ?? 0) * 60 + Number(seconds?.[1] ?? 0));
  const reps = take(new RegExp(`(?:\\bfor|\\btimes|\\bx|×|\\bby)\\s*${N}`)) ?? take(new RegExp(`${N}\\s*reps?\\b`));
  if (reps) out.reps = Math.round(Number(reps[1]));
  text = text.replace(/\breps?\b/g, ' ');
  const weight = take(new RegExp(`${N}\\s*(kilos?|kilograms?|kgs?|pounds?|lbs?)?`));
  if (weight) {
    out.weight = Number(weight[1]);
    if (weight[2]) out.unit = weight[2].startsWith('k') ? 'kg' : 'lb';
  }
  return Object.keys(out).length ? out : null;
}
