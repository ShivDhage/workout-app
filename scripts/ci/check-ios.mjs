// Run after `npx expo prebuild --platform ios --no-install`, which works on Linux. Compares what the iPhone app may do
// (permissions, background modes, entitlements) with the list in ios-permissions.json. `--write` accepts a change.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const plist = require('@expo/plist').default;
const LIST = new URL('./ios-permissions.json', import.meta.url);

const read = (file) => plist.parse(readFileSync(file, 'utf8'));
const info = read('ios/Workout/Info.plist');
const now = {
  permissions: Object.fromEntries(
    Object.entries(info)
      .filter(([key]) => key.endsWith('UsageDescription'))
      .sort(([a], [b]) => a.localeCompare(b)),
  ),
  backgroundModes: [...(info.UIBackgroundModes ?? [])].sort(),
  app: read('ios/Workout/Workout.entitlements'),
  widget: read('ios/.targets/WorkoutWidget/generated.entitlements'),
};
const text = JSON.stringify(now, null, 2) + '\n';
if (process.argv.includes('--write')) writeFileSync(LIST, text);
else if (text !== JSON.stringify(JSON.parse(readFileSync(LIST, 'utf8')), null, 2) + '\n') {
  console.error(
    `What the iPhone app may do has changed:\n${text}\nIf that is meant: node scripts/ci/check-ios.mjs --write`,
  );
  process.exit(1);
}
console.log('iPhone permissions match the list.');
