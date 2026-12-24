# Phase 1 plan: workout cards and exercise library

## Layers

```
src/domain    pure logic, no React or database imports, unit tested
src/db        SQL only: migrations, seed, one repository file per area
src/platform  device features behind small interfaces, with fallbacks
src/state     hooks that connect screens to the database, theme and toasts
src/ui        generic building blocks (text, button, stepper, collapsible)
src/components  workout and exercise pieces
src/app       routes only
```

## Decisions

1. **SDK 58.** 59 is still tagged `next`, so it is not stable yet.
2. **Tables now:** exercises, exercise_media, workouts, workout_groups, workout_exercises, planned_sets, settings. Phase 2 adds sessions in its own migration.
3. **Additions to the spec's model:** `planned_sets.target_weight_unit`, because weight is stored as entered, and `exercises.edited_at`, so reseeding never overwrites an exercise the user changed.
4. **Seed file is generated** by `scripts/build-library.ts` from the upstream JSON. Ids are derived from the source id, so every install has the same ids and backups restore cleanly.
5. **The builder saves every change at once.** Each action is a pure function from workout to workout, then `saveWorkout` writes the difference in one transaction. Undo saves the previous version. There is no Save button to forget.
6. **Writes are queued.** `withTransactionAsync` is not exclusive, so two overlapping writes would share a transaction.
7. **Files are stored by relative name.** iOS changes the app container path on update, so an absolute path would break.
8. **Photos download when first needed** (an exercise is opened or added to a workout) into app storage, not a cache the system can empty.
9. **YouTube** plays in a WebView from a small HTML page whose base URL is the app identity. Any player error falls back to the photos.
10. **Drag to reorder is built on Gesture Handler and Reanimated**, both already installed, so there is no extra library to keep compatible. Move up and Move down do the same through the menu.

## Routes

- `(tabs)/(workouts)`: list, `workout/[id]` card
- `(tabs)/exercises`: search and filters, `[id]` detail
- `(tabs)/settings`: theme, units, about
- Modals: `edit-workout/[id]`, `edit-sets/[id]`, `pick-exercise`, `edit-exercise/[id]`, `filters`

## Estimated time

Each set is reps × 4 s (doubled for each side) or its duration, plus 15 s to change position. A group rests once per round. Add 2 minutes per group for setup and round to 5 minutes. The sample workout comes out at about 55 minutes.

## Tests

Set summaries, time estimate, muscle mapping, movement patterns, YouTube links, search and filters, and every builder action. Migrations, repeat seeding, save, undo and soft delete run against real SQLite through `node:sqlite`.

## Added during the work

The owner has no Mac, so `.github/workflows/ios-sideload.yml` builds an unsigned `.ipa` to sideload from Windows.
The toast is drawn in a full window overlay on iOS, because native modals cover ordinary views.
