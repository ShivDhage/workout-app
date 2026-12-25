// The numbers behind the README badges. CI runs both halves; nothing here is typed in by hand.
//   node scripts/ci/badges.mjs read tests.json coverage-summary.json   one test run as a line of JSON
//   node scripts/ci/badges.mjs write <folder>                          the badge files, from RUNS: one such line per run
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

function read(testsFile, coverageFile) {
  const tests = readJson(testsFile);
  if (!tests) return null;
  return {
    passed: tests.numPassedTests,
    // A file that does not even load has no failed tests in it, only a failed file.
    failed: tests.numFailedTests + tests.numRuntimeErrorTestSuites,
    lines: readJson(coverageFile)?.total.lines.pct ?? null,
  };
}

const badge = (label, message, color) => ({ schemaVersion: 1, label, message, color });
const UNKNOWN = ['no result', 'lightgrey'];

function testsBadge(runs) {
  const worst = runs.filter(Boolean).sort((a, b) => b.failed - a.failed || a.passed - b.passed)[0];
  if (worst?.failed) return badge('tests', `${worst.passed} passed, ${worst.failed} failed`, 'red');
  // One run that never finished says nothing about the tests in it, so the other cannot speak for both.
  if (!runs.length || runs.includes(null) || !worst.passed) return badge('tests', ...UNKNOWN);
  return badge('tests', `${worst.passed} passed`, 'brightgreen');
}

function coverageBadge(runs) {
  const label = 'logic coverage';
  const lines = runs.map((run) => run?.lines);
  if (!lines.length || !lines.every(Number.isFinite)) return badge(label, ...UNKNOWN);
  const least = Math.floor(Math.min(...lines));
  // Not green or red: the limits are per folder, and the CI badge says whether they were met.
  return badge(label, `${least}%`, 'blue');
}

const [command, ...files] = process.argv.slice(2);
if (command === 'read') console.log(JSON.stringify(read(...files)));
else if (command === 'write') {
  const runs = (process.env.RUNS ?? '')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line.trim() || 'null'));
  for (const [name, content] of Object.entries({ tests: testsBadge(runs), coverage: coverageBadge(runs) })) {
    console.log(name, content.message);
    writeFileSync(join(files[0], `${name}.json`), `${JSON.stringify(content)}\n`);
  }
} else throw new Error('Say read or write.');
