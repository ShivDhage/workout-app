// node scripts/ci/check-commits.mjs origin/main   checks every commit since then: author, message and size.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const OWNER = '30185880+shivdhage@users.noreply.github.com';
const HEADER = /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9-]+\))?!?: \S.*$/;
const WARN_LINES = 400;
const MAX_LINES = 1000;
// Generated or bulk data, which nobody reads line by line.
const NOT_COUNTED =
  /^(package-lock\.json|eslint-suppressions\.json|src\/data\/|scripts\/curated\.json|__tests__\/data\.lock\.json|docs\/design\/|assets\/)/;

export function checkCommit({ email, subject, body, lines }) {
  const errors = [];
  const warnings = [];
  const bot = email === '49699333+dependabot[bot]@users.noreply.github.com';
  const revert = /^Revert ".+"$/.test(subject);
  if (!bot && email.toLowerCase() !== OWNER)
    errors.push('the author must be the owner, with the GitHub no-reply address');
  if (!revert && !HEADER.test(subject))
    errors.push('the message must start like "fix: keep logged sets when swapping an exercise"');
  if (subject.length > 72 && !bot && !revert)
    errors.push(`the first line has ${subject.length} characters, the limit is 72`);
  if (lines > MAX_LINES && !revert && !/^Large-change: \S+/m.test(body))
    errors.push(`${lines} changed lines. Split it, or say why not on a line "Large-change: <reason>"`);
  else if (lines > WARN_LINES) warnings.push(`${lines} changed lines. Is this really one change?`);
  return { errors, warnings };
}

function main(base) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  const ids = git('rev-list', '--no-merges', '--reverse', `${base}..HEAD`).split('\n').filter(Boolean);
  let failed = false;
  for (const id of ids) {
    const [email, subject, body] = git('show', '-s', '--format=%ae%x00%s%x00%b', id).split('\0');
    const lines = git('show', '--numstat', '--no-renames', '--format=', id)
      .split('\n')
      .map((l) => l.split('\t'))
      .filter(([, , file]) => file && !NOT_COUNTED.test(file))
      .reduce((sum, [added, removed]) => sum + (Number(added) || 0) + (Number(removed) || 0), 0);
    const { errors, warnings } = checkCommit({ email, subject, body, lines });
    errors.forEach((e) => console.error(`error   ${id.slice(0, 7)} ${subject}\n        ${e}`));
    warnings.forEach((w) => console.warn(`warning ${id.slice(0, 7)} ${subject}\n        ${w}`));
    failed ||= errors.length > 0;
  }
  if (failed) process.exit(1);
  console.log(`${ids.length} commits checked.`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv[2] ?? 'origin/main');
