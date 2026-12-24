// node scripts/ci/check-files.mjs [origin/main]   with a branch, every commit since then is checked too.
// This repository is public. Only known kinds of files may be tracked, so a backup, photo, export or key that
// .gitignore does not know about still fails. It names no personal data, because this file is public too.
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';

const ALLOWED = [
  /^(\.env\.example|\.gitignore|\.gitattributes|\.gitleaks\.toml|\.npmrc|\.nvmrc|\.prettierrc|\.prettierignore)$/,
  /^(README|CLAUDE|AGENTS|SECURITY|THIRD_PARTY_NOTICES|LICENSE)(\.md)?$/,
  /^(app|package|package-lock|tsconfig|eslint-suppressions)\.json$/,
  /^((metro|eslint)\.config|jest\.setup)\.js$/,
  /^\.claude\/settings\.json$/,
  /^\.vscode\/(settings|extensions)\.json$/,
  /^\.github\/[\w/.-]+\.(ya?ml|md)$/,
  /^docs\/[\w/.-]+\.(md|png)$/,
  /^assets\/images\/[\w/.@-]+\.png$/,
  /^assets\/sounds\/[\w-]+\.wav$/,
  /^(src|__tests__|scripts|plugins|eslint|modules|targets|app-intents)\/.+\.(tsx?|m?js|swift|podspec|plist)$/,
  /^modules\/[\w-]+\/expo-module\.config\.json$/,
  /^(src\/data\/(library|foods)|scripts\/curated|scripts\/ci\/ios-permissions|__tests__\/data\.lock)\.json$/,
];
const MAX_BYTES = 1_500_000;
const TEXT = [
  [/(?:\/home\/|\/Users\/|[A-Za-z]:\\+Users\\+)(?!user\b|you\b|<|runner\b)[\w.-]{2,}/, 'a path with a user name'],
  [
    /[\w.+-]+@(?!(?:[\w-]+\.)*(?:github\.com|anthropic\.com|example\.com)\b)[\w-]+\.(?:com|net|org|edu|io|me)\b/,
    'an email address',
  ],
];
// Where cameras and editors write places, dates and names.
const PNG_NOTES = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt']);

const PNG_START = '89504e470d0a1a0a';

const pngProblem = (bytes) => {
  if (bytes.toString('hex', 0, 8) !== PNG_START) return 'is not a real PNG';
  for (let at = 8; at + 12 <= bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    const chunk = bytes.toString('latin1', at + 4, at + 8);
    if (PNG_NOTES.has(chunk)) return `holds hidden notes (${chunk}). Save it again without metadata`;
    if (chunk === 'IEND') return at + 12 === bytes.length ? null : 'has something after the picture';
  }
  return 'is cut off';
};

// What was found is never printed: CI logs are public as well.
const textProblems = (where, text) =>
  text
    .split('\n')
    .flatMap((line, i) => TEXT.filter(([p]) => p.test(line)).map(([, what]) => `${where}:${i + 1}: ${what}.`));

function check(file, bytes, where = file) {
  const problems = [];
  if (!ALLOWED.some((kind) => kind.test(file)))
    problems.push(
      `${where}: not a known kind of file. If a stranger may read it, add it to scripts/ci/check-files.mjs.`,
    );
  if (bytes.length > MAX_BYTES) problems.push(`${where}: ${bytes.length} bytes, over the limit of ${MAX_BYTES}.`);
  if (file.endsWith('.png')) {
    const problem = pngProblem(bytes);
    if (problem) problems.push(`${where}: ${problem}.`);
  } else if (!file.endsWith('.wav') && file !== 'package-lock.json')
    problems.push(...textProblems(where, bytes.toString('utf8')));
  return problems;
}

const git = (...args) => execFileSync('git', args, { maxBuffer: 1 << 28 });
const list = (...args) =>
  git(...args)
    .toString()
    .split('\0')
    .filter(Boolean);

const problems = [];
const files = list('ls-files', '-z');
for (const file of files) {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) continue; // Deleted, not committed yet.
  if (stat.isFile()) problems.push(...check(file, readFileSync(file)));
  else problems.push(`${file}: links are not allowed.`);
}

// Nothing is squashed, so a file that one commit adds and the next removes would stay public.
const base = process.argv[2];
const commits = base ? git('rev-list', '--no-merges', `${base}..HEAD`).toString().split('\n').filter(Boolean) : [];
for (const id of commits) {
  const short = id.slice(0, 7);
  problems.push(...textProblems(`message of ${short}`, git('show', '-s', '--format=%B', id).toString()));
  for (const file of list(
    'diff-tree',
    '-r',
    '-z',
    '--no-commit-id',
    '--no-renames',
    '--name-only',
    '--diff-filter=AMT',
    id,
  ))
    problems.push(...check(file, git('show', `${id}:${file}`), `${short} ${file}`));
}

if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  process.exit(1);
}
console.log(`${files.length} files and ${commits.length} commits: all of a known kind, nothing personal found.`);
