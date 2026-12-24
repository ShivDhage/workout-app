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
    /[\w.+-]+@(?!(?:[\w-]+\.)*(?:noreply\.github\.com|anthropic\.com|example\.com)\b)[\w-]+\.(?:com|net|org|edu|io|me)\b/,
    'an email address',
  ],
];
// Where cameras and editors write places, dates and names.
const PNG_NOTES = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt']);

const pngChunks = (bytes) => {
  const found = [];
  for (let at = 8; at + 8 <= bytes.length; at += 12 + bytes.readUInt32BE(at))
    found.push(bytes.toString('latin1', at + 4, at + 8));
  return found;
};

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const problems = [];
for (const file of files) {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) continue; // Deleted, not committed yet.
  if (!ALLOWED.some((kind) => kind.test(file)))
    problems.push(
      `${file}: not a known kind of file. If a stranger may read it, add it to scripts/ci/check-files.mjs.`,
    );
  if (!stat.isFile()) {
    problems.push(`${file}: links are not allowed.`);
    continue;
  }
  if (stat.size > MAX_BYTES) problems.push(`${file}: ${stat.size} bytes, over the limit of ${MAX_BYTES}.`);
  const bytes = readFileSync(file);
  if (file.endsWith('.png')) {
    const notes = pngChunks(bytes).filter((c) => PNG_NOTES.has(c));
    if (notes.length)
      problems.push(`${file}: holds hidden notes (${notes.join(', ')}). Save it again without metadata.`);
  } else if (!file.endsWith('.wav') && file !== 'package-lock.json') {
    bytes
      .toString('utf8')
      .split('\n')
      .forEach((line, i) => {
        // The line itself is not printed: CI logs are public as well.
        for (const [pattern, what] of TEXT) if (pattern.test(line)) problems.push(`${file}:${i + 1}: ${what}.`);
      });
  }
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${files.length} files: all of a known kind, nothing personal found.`);
