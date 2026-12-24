// Builds src/data/library.json from free-exercise-db and our own cues.
// Usage: node scripts/build-library.mjs path/to/exercises.json
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const source = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const curated = JSON.parse(readFileSync(new URL('./curated.json', import.meta.url), 'utf8'));

function uuid(name) {
  const h = createHash('sha1').update(`workout-app:${name}`).digest('hex');
  const variant = ((parseInt(h[16], 16) & 3) | 8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function shorten(steps) {
  let text = '';
  for (const sentence of steps.join(' ').match(/[^.!?]+[.!?]+/g) ?? steps) {
    if (text && text.length + sentence.length > 320) break;
    text += sentence;
  }
  return text.trim();
}

const rows = [...source, ...curated.extra].map((raw) => {
  const own = curated.exercises[raw.id] ?? {};
  return {
    id: uuid(raw.id),
    mediaId: uuid(`${raw.id}:photos`),
    key: raw.id,
    name: own.name ?? raw.name,
    aliases: [...new Set([...(own.aliases ?? []), ...(own.name && own.name !== raw.name ? [raw.name] : [])])],
    force: raw.force,
    category: raw.category,
    equipment: own.equipment ?? raw.equipment ?? 'other',
    mechanic: raw.mechanic,
    primaryMuscles: own.primary ?? raw.primaryMuscles,
    secondaryMuscles: own.secondary ?? raw.secondaryMuscles,
    instructions: shorten(raw.instructions ?? []),
    cues: own.cues ? Object.fromEntries(['setup', 'move', 'breathe', 'avoid'].map((k, i) => [k, own.cues[i]])) : null,
    hasPhotos: (raw.images?.length ?? 0) >= 2,
  };
});

const unknown = Object.keys(curated.exercises).filter((id) => !rows.some((r) => r.key === id));
if (unknown.length) throw new Error(`Unknown ids in curated.json: ${unknown}`);

const version = createHash('sha1').update(JSON.stringify(rows)).digest('hex').slice(0, 12);
writeFileSync(new URL('../src/data/library.json', import.meta.url), JSON.stringify({ version, exercises: rows }));
console.log(`${rows.length} exercises, ${rows.filter((r) => r.cues).length} with cues, version ${version}`);
