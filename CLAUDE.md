# Workout app

Personal, offline workout app for one person. Expo SDK 58, iPhone first, Android must stay buildable. No server, no
accounts, no paid services. **This repository is public.**

The owner uses Windows with WSL and an iPhone, no Mac. They try changes in Expo Go, and install the `.ipa` built by
`.github/workflows/ios-sideload.yml`.

Rules marked **[CI]** fail the pull request ([what each check caught](docs/CHECKS.md)). The rest are checked by you and
shown in the pull request.
If documents disagree: the owner's latest message, then this file, then `docs/PROGRESS.md`, then `docs/SPEC.md`.

## Start of every session

1. Use the Node version in `.nvmrc`; `npm ci` refuses any other.
2. `git fetch && git status && git log --oneline -10 origin/main`. Read `docs/PROGRESS.md`. Read only the part of
   `docs/SPEC.md` for the area you will change.
3. Look up any fact you will rely on or repeat (see "Facts go stale").

## Commands

- `npm run verify`: files, format, lint, types, tests and commit messages. About a minute. Fetch `origin/main` first.
  CI also runs the tests in a second time zone and with coverage limits, scans for secrets, audits packages, builds both apps, and checks the app's size and iPhone permissions.
- `npm test -- <file>` while working. `npm run phone`: Expo Go through a tunnel, which is what works from WSL.
- Add a package with `npx expo install <name>`, never `npm install <name>`. Packages may not run install scripts.
  Held versions are in `docs/PROGRESS.md`.
- Look up Expo and React Native APIs for SDK 58 in the installed type definitions or
  `https://docs.expo.dev/versions/v58.0.0/`, not from memory.

## Layout

```
src/domain      pure logic: no React, Expo, database or clock [CI: lint]
src/db          all SQL: migrations, seed, one file per area
src/data        bundled exercises and foods, built by scripts/ (exercise ids never change [CI])
src/platform    device features behind small interfaces (.ios.ts where iOS differs)
src/state       hooks between screens and the database
src/ui          generic building blocks
src/components  workout and exercise pieces
src/app         routes only
modules, targets, app-intents   Swift code. ios/ and android/ are generated: never create or edit them
scripts, scripts/ci             build the data; the checks that CI runs
```

## Code rules

- Works offline, except YouTube, online food search and first-time photo downloads.
- Every logged value is saved when it is tapped or typed, not on blur. Killing the app loses nothing.
- Nothing the owner logged is overwritten or dropped without an undo or a confirmation.
- Never edit an existing migration; append one, then run `npm run data:lock`. A new table joins `TABLES` and `SINCE` in
  `src/db/backup.ts`. **[CI: test]**
- Ids are UUIDs. Every table has `created_at`, `updated_at`, `deleted_at`. Deletes are soft and undoable.
- Instants are UTC; a workout's local date is stored separately as `YYYY-MM-DD`.
- Never read the clock while rendering: the React Compiler caches it. Use `useToday()` or `useNow()`. **[CI: lint]**
- Weight is stored as entered (`weight_value`, `weight_unit`) plus `weight_kg`. Never show a rounded conversion, and
  never compare or prefill across units without converting.
- Never import an iOS-only package or `expo-sqlite` from a screen or component. **[CI: lint]**
- Text a person typed or pasted can be wrong. A parser says what it did not understand; it never guesses silently.
- Wait for every promise, or show the person that it failed. `eslint-suppressions.json` lists old exceptions and may only
  shrink: fix one, then `npx eslint . --prune-suppressions`. **[CI: lint]**
- Never invent sets, reps, YouTube links or video ids. No keys in the app.

## Changing behaviour

- **Bug:** first write a test that fails because of the bug, at the level where the owner meets it (a screen test for
  a screen bug). Then fix it. Then search the whole of `src` for the same mistake and fix or list every other place.
  Put the test name, the search you ran and its hits in the pull request.
- **Feature:** write the acceptance examples first, including at least: empty, two of the same thing, mixed units,
  the plan changed since last time, and an interrupted or repeated action. Skip only what cannot apply.
- A screen that writes data needs a screen test that uses it the way a thumb does (type, then press a button without
  leaving the field).
- Do not derive a test's expected value from the code's output. Work it out from the spec or by hand.
- One feature at a time: merged and its checks shown before the next starts, even when asked for several.

## Commits and pull requests

- Work on a short-lived branch from `main`. Never push to `main`.
- One purpose per commit, Conventional Commits (`fix: keep ticked sets when swapping`), at most 72 characters and 1,000
  changed lines. The body says why. The owner is the author, with the GitHub no-reply address; Claude goes in
  `Co-Authored-By`. **[CI]** Every commit should pass `npm run verify`.
- One topic per pull request, small enough to review in one sitting. Split larger ones or say why.
- Fill in every line of the pull request template. Merge with a merge commit, never squash. Never bypass a failed check,
  skip a test or loosen a rule to get green; if the check is wrong, fix it in its own commit.
- If a change makes a document wrong, change the document in the same pull request.

## Independent review

Needed before merging changes to: migrations, backup or restore, anything that writes or deletes logged data, dates and
schedule, weight or record calculations, parsers, permissions, native code, workflows, or this file. Use **one**
reviewer that did not write the code. Give it the diff and the relevant spec, not your reasoning, and ask it to break
the change with concrete inputs. Turn each confirmed finding into a failing test. Not needed for wording, styling,
docs or patch updates. Review the whole app with several reviewers only when the owner asks or before a big release.

## Saying it is done

"Done" means merged, CI green, and the evidence is in the pull request. Always say how far it was tested, with the exact
words below, and never a higher level than you reached:

`logic tested` → `screen tested` → `seen in web preview` → `owner tried in Expo Go` → `owner tried installed app`

- The last two come only from the owner, recorded in `docs/PROGRESS.md` with date and commit.
- Web preview does not prove keyboard, focus, haptics, background, notification or native behaviour. A change that
  touches these is reported as "**not tested on a phone**" first, not in a footnote, with 1 to 5 steps for the owner to try.
- A test count is not evidence that a feature works. Name what was exercised and what was not.
- If something was skipped, failed or guessed, say so in the first lines.

## Facts go stale

Check, then state; add the date when you write one in a document or memory. If a fact changes, recheck what was
decided because of it.

- Visibility and default branch: `gh api repos/{owner}/{repo} --jq '.visibility, .default_branch'`
- Versions: `package.json`, `npx expo install --check`. Newest SDK: `npm view expo dist-tags`
- CI and build state: `gh api repos/{owner}/{repo}/actions/runs`. Cost: runner label, visibility, GitHub's billing page

## Personal data

- The owner's workouts, weights, body data, food, photos, handle and routes never go in the repository, commit messages,
  pull requests, screenshots or files kept with the project. This includes small excerpts and renamed copies.
- When the owner pastes real data for reference, use it in memory only. Write an invented example with the same _shape_.
  Before pushing, search the diff for distinctive lines of what was pasted.
- Before the first push of any new kind of file, ask: "is this fine for a stranger to read?" Backups and exports
  belong outside the project folder: `npm run phone` serves the folder on a public address.
- If personal data was pushed, stop and tell the owner. A later commit does not remove it from history.

## Ask or decide

Ask first: rewriting history or force-pushing, deleting data or branches you did not make, visibility, anything that costs
money or needs an account, dropping or adding a feature, a new permission, an unheld major upgrade, or a rule whose
answer changes the owner's numbers (what counts as a streak or a record).
Decide yourself and mention it: structure, naming, tests, libraries already installed, order of work, small wording.

## After a mistake

In the same pull request as the fix: name the cause in one sentence, sweep for others, then add the strongest guard that
fits: type or schema, lint rule, test, CI step, and only last a line here. Prove that the guard fails on the old code. Keep
this file under 150 lines: when adding a line, remove one that is now enforced or never used.
