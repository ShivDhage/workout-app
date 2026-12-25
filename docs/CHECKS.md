# What the checks are for

Every pull request runs `.github/workflows/ci.yml`. Each check is here because something slipped through, or because
breaking the code on purpose showed that nothing would notice. When a mistake gets past all of them, add a row.

| Mistake                                                              | What stops it now                                                                                     |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `.gitignore` missed `.env`, backups and notes                        | `check-files.mjs` lets only known kinds of files in, so an unknown one fails too                      |
| Lines from a real workout plan in tests and help text                | No tool can know them. CLAUDE.md, "Personal data", and the pull request template ask for it           |
| Personal files readable through `npm run phone`                      | `metro.config.js` lets the server see only the folders the app is made of. Checked by hand, not by CI |
| Photos that carry places or names                                    | `check-files.mjs` refuses images with notes inside                                                    |
| An older app opening newer data, or an update failing without a word | `upgrade.test.ts` and `crash.test.tsx`                                                                |
| A key in any commit                                                  | gitleaks on the whole history, and GitHub's own push protection                                       |
| Huge commits, or commits without the owner as author                 | `check-commits.mjs`                                                                                   |
| 121 passing tests, and no screen ever opened                         | `every-screen.test.tsx` opens each route it finds in `src/app`                                        |
| Tests that pass whatever the code does                               | Not automatic. Break the code on purpose when adding a test                                           |
| "The repository is private"                                          | CLAUDE.md, "Facts go stale": the command that answers it                                              |

## The 13 serious findings of the first review

| Finding                                        | What stops it, or the next one like it                                                        |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1. A typed weight lost when a button is tapped | Screen tests that tap without closing the keypad, and lint: no new `onBlur` saving            |
| 2. Swapping an exercise dropped logged sets    | Screen test; CLAUDE.md asks for "the plan changed" and "interrupted" cases                    |
| 3. Last time taken from the wrong place        | Database tests with the same exercise twice                                                   |
| 4. Suggested weight from unlike sets           | Unit tests with uneven sets                                                                   |
| 5. Streak judged by one goal for all weeks     | Unit tests with weeks of different length                                                     |
| 6. Yesterday's date after midnight             | Lint: no clock while rendering (30 places in the version reviewed). Tests in two time zones   |
| 7. Every query rerun on each tap               | Store tests on which queries run. Time on a real phone is not measured                        |
| 8. The unit of a set shown wrong               | Screen test with mixed units                                                                  |
| 9. Imported history made timed                 | Screen test through the import itself                                                         |
| 10. An unfinished run overwritten              | Screen test                                                                                   |
| 11. An incomplete backup wiped the app         | `backup-safety.test.ts`: ten kinds of damage, a cut-off file, and a failure at each statement |
| 12, 13. Meals and requests misread             | Unit tests. New wording will still be missed: parsers must say what they did not understand   |

## Limits that can be raised with a reason

- App size: `scripts/ci/check-bundle.mjs`
- What the iPhone app may do: `scripts/ci/ios-permissions.json`
- Test coverage of `src/domain` and `src/db`: `coverageThreshold` in `package.json`
- Lines in one commit: a line `Large-change: <reason>` in its message

## The README badges

- **CI** is GitHub's own, for `main`. The iPhone build has none: it also fails when GitHub has no free Mac, as on
  2026-12-25, which says nothing about the app.
- **tests** and **logic coverage** are written by the `badges` job after each push to `main`, from the run in the two
  time zones that did worse. The numbers live on the `badges` branch, so nothing is pushed to `main`. shields.io draws
  them, a few minutes late at most. When a test run ends without numbers they say "no result".
- Coverage is of `src/domain` and `src/db` only, for the reason below.

## Left out on purpose

- **Required approval, CODEOWNERS:** one person, who cannot approve pull requests opened under their own account.
- **Screenshot comparison:** the browser version differs from the phone and hid the keypad bug. Attach pictures instead.
- **Git hooks:** CI repeats them and they are easy to skip.
- **A coverage target for screens:** it rewards easy tests. Every screen is opened, and risky ones are used.
- **Crash reporting services:** they send data away from the phone.
- **Signed releases, SBOM, release branches, a hand-written changelog:** nobody but the owner installs the app.
- **`expo-doctor` as a blocker:** it fails when Expo publishes a patch. CI shows its result. `npm audit` does block, at
  high severity only: that is rare, and worth stopping for even when the change did not cause it.

## Not covered

Nothing here runs on an iPhone. Keypad, notifications, lock screen, Health, Bluetooth, camera, signing and speed are only
known to work once the owner has tried them.
