@AGENTS.md

# Workout app

Spec: `docs/SPEC.md`. Progress: `docs/PROGRESS.md`. Work one phase at a time and stop after each.

The owner uses Windows and an iPhone 16 Pro (iOS 27), with no Mac. They try changes in Expo Go and install the app by
sideloading the `.ipa` from `.github/workflows/ios-sideload.yml`.

## Commands

`npm start` · `npm test` · `npm run typecheck` · `npm run lint` · `npx expo export --platform android`

## Layout

```
src/domain      pure logic, unit tested
src/db          all SQL: migrations, seed, one file per area
src/platform    device features behind small interfaces (.ios.ts where iOS differs)
src/state       hooks between screens and the database
src/ui          generic building blocks
src/components  workout and exercise pieces
src/app         routes only
modules         local native module (Swift), autolinked
targets/widget  lock screen timer and home screen widget (Swift)
app-intents     Siri and Shortcuts actions (Swift)
scripts         builds src/data/library.json (ids are stable, keep them so)
```

## Engineering rules

- Works fully offline, except YouTube playback and first-time photo downloads.
- From phase 2, every logged set is written as soon as it is tapped. Killing the app loses nothing.
- All ids are UUIDs. Every table has `created_at`, `updated_at`, `deleted_at`. Deletes are soft and undoable.
- Instants are UTC; a workout's local date is stored separately as `YYYY-MM-DD`.
- Weight is stored as entered (`weight_value`, `weight_unit`) plus `weight_kg`. Never show a rounded conversion.
- Never import an iOS-only package from a screen. Keep the Android export working.
- Never invent YouTube links or video ids.
- Never edit an existing migration; add a new one.
