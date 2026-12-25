// npm run data:lock            adds new migrations and exercises to __tests__/data.lock.json
// node scripts/data-lock.mjs --check origin/main   (CI) the lock file itself only grew since the base branch
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const LOCK = '__tests__/data.lock.json';
const read = async (get) => {
  const js = stripTypeScriptTypes(get('src/db/migrations.ts'));
  const { MIGRATIONS } = await import(`data:text/javascript,${encodeURIComponent(js)}`);
  const { exercises } = JSON.parse(get('src/data/library.json'));
  return {
    migrations: MIGRATIONS.map((m) => createHash('sha256').update(m).digest('hex').slice(0, 16)),
    library: Object.fromEntries(exercises.map((e) => [e.key, [e.id, e.mediaId]])),
  };
};
const problems = (old, now) => [
  ...old.migrations.flatMap((h, i) =>
    now.migrations[i] === h ? [] : [`migration ${i + 1} was edited, moved or removed`],
  ),
  ...Object.entries(old.library).flatMap(([key, ids]) =>
    String(now.library[key]) === String(ids) ? [] : [`library id changed or gone: ${key}`],
  ),
];

const now = await read((f) => readFileSync(f, 'utf8'));
// Where this branch left the other one, so that what the other added since is not taken for something removed here.
const base =
  process.argv[2] === '--check'
    ? execFileSync('git', ['merge-base', process.argv[3], 'HEAD'], { encoding: 'utf8' }).trim()
    : null;
const old = base
  ? await read((f) => execFileSync('git', ['show', `${base}:${f}`], { encoding: 'utf8', maxBuffer: 1 << 26 }))
  : existsSync(LOCK)
    ? JSON.parse(readFileSync(LOCK, 'utf8'))
    : { migrations: [], library: {} };
const found = problems(old, now);
if (found.length) {
  console.error(found.join('\n'));
  process.exit(1);
}
if (!base) writeFileSync(LOCK, JSON.stringify(now) + '\n');
console.log(
  `${now.migrations.length} migrations, ${Object.keys(now.library).length} exercises: nothing released was changed`,
);
