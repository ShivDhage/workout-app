# Plan: phases 2 to 4

Built back to back at the owner's request, and committed together.

## Data (migration 2 and 3, never edit migration 1)

- `sessions`, `session_exercises`, `session_sets` as in the spec, plus `sessions.rest_ends_at` and `rest_seconds`
  so the rest timer survives a restart.
- `group_snapshot` = `{ key, kind, colourIndex }`. `plan_snapshot` = the planned item (sets, rest, sides, modifiers).
- `schedule_rules`, `schedule_overrides` in migration 3.

## Rules

- Starting a workout copies the plan into session tables and creates every set row, unticked, prefilled from the
  same set number last time, else from the plan. Every change writes straight to the database.
- Only one active session. On launch, an active session is reopened.
- Superset: after a set, highlight moves to the next exercise in the group with sets left. Rest starts only when the
  round ends (no later exercise in the group has a set left in this round).
- Volume = weight_kg × reps over ticked working sets (both sides count once per logged set; ×2 when each side).
- Epley; one rep is the weight; e1RM only for working sets of 1 to 12 reps. Warm-ups never count.
- A new record needs earlier history for that exercise, so a first workout is not all records.
- "Update workout" copies ticked sets (reps, weight) into the plan, adds added exercises, applies swaps and removals.
  Skipped exercises stay in the plan unchanged.
- Dates are `YYYY-MM-DD` strings and date arithmetic is done in UTC, so daylight saving cannot shift a day.
  "Today" comes from the phone's local clock.
- Changing a weekday ends the old rules yesterday and adds new ones from today.
- Day status: done (any session that day), else planned (today or later), else missed, else rest. Never stored.
- Backup = every row of every table. Restore replaces everything in one transaction after writing a safety copy.
  Own video clips and story photos are files and are not in the backup.

## Story export

- `domain/story.ts` lays out on a 1080 × 1920 canvas: comfortable rows, then tighter rows, then numbered pages.
  Text never below 26 px. Top and bottom 250 px have no text.
- The view is drawn at 1080 / pixelRatio points, captured, and the PNG header is read to confirm the size.
- Card only is a transparent PNG trimmed to the card, for use as a sticker.
- `react-native-share` is loaded lazily: Expo Go does not contain it, so the Instagram button is hidden there.

## Screens

Tabs: Today, Workouts, History, Exercises, Settings. Full screen: active workout. Sheets: schedule, finish summary,
story, add past workout. Stack: history entry, exercise progress, backup.

## Sideload build

`expo-notifications` adds the push entitlement, which a free Apple ID cannot sign. A config plugin removes it.
