// node scripts/ci/check-bundle.mjs dist   after `npx expo export --platform ios`. Raising a limit needs a reason.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LIMITS = { code: 8_300_000, assets: 800_000 };

const size = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .reduce((sum, f) => sum + statSync(join(f.parentPath, f.name)).size, 0);

const root = process.argv[2] ?? 'dist';
const now = { code: size(join(root, '_expo')), assets: size(join(root, 'assets')) };
for (const part of Object.keys(LIMITS)) {
  console.log(`${part}: ${now[part]} of ${LIMITS[part]} bytes`);
  if (now[part] > LIMITS[part] || now[part] === 0) process.exitCode = 1;
}
if (process.exitCode) console.error('The app grew past its limit, or the export is empty.');
