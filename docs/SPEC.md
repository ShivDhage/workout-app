> The original brief of 2026-12-23, kept as it was. Where it differs, the newest wins: `CLAUDE.md` for how to work and
> `docs/PROGRESS.md` for what was built and changed.

# Build my workout app

You are building a personal, phone-first workout app for one user (me). It is **iPhone first**, built so an Android version can be added later without a rewrite. There is no login, no payments, no ads, no server and no watch app. Work through the phases below **one at a time**. Each phase must end with an app I can run on my phone.

## How to work

1. Before writing code, save this whole file as `docs/SPEC.md`. Create a short `CLAUDE.md` with the commands, the folder layout, the rules in "Engineering rules" and a pointer to the spec. Create `docs/PROGRESS.md` to track phases.
2. Ask me only two things first: which iPhone model and iOS version I have, and whether I have a Mac that runs Xcode 27. Use the answers for the "Running it on my phone" steps. Start Phase 1 without waiting if you can.
3. Build **Phase 1 only**, then stop. Tell me what to try on my phone, as a short checklist. Do not start the next phase until I say so.
4. At the end of every phase: type check, lint, unit tests and `npx expo-doctor` all pass; `docs/PROGRESS.md` is updated; the work is committed to git.
5. If something in this file conflicts with the current Expo docs, follow the docs and tell me what changed. Look up library APIs instead of recalling them, and check that every package you add is maintained and supports the installed React Native version.
6. If `docs/design/` contains `mock-cards.png`, `mock-logging-story.png` or `story-export.png`, look at them first. They show the intended look.

## Tech choices

- **Expo + React Native + TypeScript (strict)**, with Expo Router. Start on Expo SDK 58: `npx create-expo-app@latest --template default@sdk-58`. If SDK 59 is stable by the time you run this (expected in early January 2027), use that instead. Do not start on a beta. Remove the template's sample screens.
- **Use the newest stable version of everything that the chosen SDK supports.** SDK 58 brings React Native 0.88 and React 19. Keep the template's typed routes and React Compiler turned on, and build with Xcode 27 and the iOS 27 SDK.
- **Minimum iOS 26**, unless my phone is older. Check at runtime for anything that needs iOS 27.
- **Native iOS look:** Expo Router native tabs (`expo-router/native-tabs`), which draw the system Liquid Glass tab bar, and native sheets, menus and swipe actions. Use `expo-glass-effect` or `@expo/ui` for floating controls only. Workout cards stay solid so they are easy to read in a gym. Respect Reduce Transparency.
- **Development build, not Expo Go.** Direct Instagram sharing and later lock-screen features need native code.
- Install native packages with `npx expo install` so versions match the SDK.
- **expo-sqlite** is the single source of truth, with numbered migrations tracked by `PRAGMA user_version`. Turn on foreign keys and WAL. Keep SQL in a data layer, never in components.
- Reanimated and Gesture Handler for expanding, swiping and dragging. `react-native-svg` for charts, drawn by hand. Do not add a chart library.
- `react-native-body-highlighter` for the muscle map, `react-native-view-shot` for the story image, `react-native-share` for Instagram Stories, `expo-sharing` and `expo-media-library` for the other share options, `react-native-webview` for YouTube, `expo-video` for my own clips, `expo-keep-awake`, `expo-haptics`, `expo-notifications` (local only).
- For drag to reorder, check that the library supports the installed Reanimated version before you add it. Always offer "Move up" and "Move down" as an accessible alternative.

### Engineering rules

- The app works fully offline, except YouTube playback and first-time photo downloads.
- Every logged set is written to the database as soon as I tap it. Closing or crashing the app mid-workout loses nothing, and reopening it returns me to the active workout.
- All ids are UUIDs, and every table has `created_at`, `updated_at` and `deleted_at`, so sync can be added later. Deletes are soft and can be undone.
- Store instants in UTC, and store a workout's local calendar date separately as `YYYY-MM-DD`. Weekday logic uses the local date.
- Store weight as I entered it (`weight_value`, `weight_unit`) plus a derived `weight_kg` for calculations. Never show me a rounded conversion of a number I typed.
- Pure logic (volume, one-rep max, records, schedule resolution, unit conversion, story layout) lives in `src/domain` with unit tests.
- **Keep Android possible.** Screens, `src/domain` and the database are shared code. Anything that exists only on iOS (Live Activities, Siri, Apple Health, on-device AI, glass effects) sits behind a small interface in `src/platform`, with an `.ios.ts` version and a safe fallback. Never import an iOS-only package from a screen. Set both `ios.bundleIdentifier` and `android.package`. At the end of each phase, `npx expo export --platform android` must still succeed. Do not spend time on Android design or testing until I ask.
- Never invent YouTube links or video ids. Leave the field empty if you cannot verify one.

## Look and feel

The signature element is the **group rail**. Each exercise is a row with a coloured circular icon, a bold name and a quiet "4 × 6" line. Exercises done together as a superset share one rounded panel and one colour, and a vertical line joins their icons. Warm up gets its own panel with a flame icon.

| Token                   | Dark (default)       | Light                 |
| ----------------------- | -------------------- | --------------------- |
| Background              | `#111015`            | `#F0EFF4`             |
| Panel                   | `#1E1C24`            | `#FFFFFF`             |
| Control                 | `#2C2A35`            | `#F0EFF4`             |
| Text                    | `#F4F3F7`            | `#1B1A20`             |
| Quiet text              | `#A9A6B5`            | `#6D6B78`             |
| Accent (buttons, ticks) | `#C2255C`            | `#C2255C`             |
| Group 1                 | `#EE7F35`            | `#EE7F35`             |
| Group 2                 | `#8A3FA6`            | `#8A3FA6`             |
| Group 3                 | `#E4E2EA`, dark icon | `#1B1A20`, white icon |

- Fonts: Figtree for text, Barlow Condensed Bold for headings and for weight and rep numbers. Bundle both.
- Dark is the default. Settings offers dark, light and system.
- Touch targets are at least 48 pt. Set completion can be reached with one thumb. Keep the screen awake during an active workout.
- Support Dynamic Type up to 130% without clipping, VoiceOver labels on every control, and Reduce Motion. Never use colour as the only signal.
- Write interface text in plain sentence case. Empty screens say what to do next.

## Core data model

- `exercises`: name, aliases, primary_muscles, secondary_muscles, equipment, mechanic, movement_pattern, metric_type (weight_reps, bodyweight_load, reps, duration, distance_time), cues (setup, move, breathe, avoid), pinned_note, default_rest_seconds, weight_step, unit_override, track_records, is_custom, source_id
- `exercise_media`: exercise_id, kind (photo_pair, youtube, local_video), uri, start_seconds, end_seconds, sort_order
- `workouts`: name, focus, estimated_minutes, sort_order, archived_at
- `workout_groups`: workout_id, kind (warmup, single, superset, circuit), colour_index, sort_order
- `workout_exercises`: group_id, exercise_id, modifiers (such as Paused or Wide grip), each_side, rest_seconds, note, sort_order
- `planned_sets`: workout_exercise_id, set_type, target_reps_min, target_reps_max, target_weight, target_seconds, sort_order
- `schedule_rules`: weekday, workout_id, sort_order, starts_on, ends_on
- `schedule_overrides`: date, workout_id, action (add, skip, move), moved_to
- `sessions`: workout_id (nullable), workout_name_snapshot, local_date, started_at, ended_at, status (active, finished, discarded), note
- `session_exercises`: session_id, exercise_id, name_snapshot, group_snapshot, plan_snapshot, status (pending, done, skipped), swapped_from_exercise_id, note, sort_order
- `session_sets`: session_exercise_id, set_type, side (both, left, right), weight_value, weight_unit, weight_kg, reps, seconds, distance_m, rpe, completed_at, sort_order
- `settings`: key, value

Two rules matter most:

- **History never changes when a workout is edited.** Starting a workout copies its plan into the session tables.
- **Schedule edits apply from today onward.** End the old rule and add a new one, so past weeks still show what was planned then.

## Phase 1: Workout cards and exercise library

**Library**

- Bundle the exercise JSON from `github.com/yuhonas/free-exercise-db` (`dist/exercises.json`, 897 exercises). Seed it once and make seeding safe to repeat.
- Map its muscles to body map areas: abdominals → abs, shoulders → deltoids, traps → trapezius, lats and middle back → upper-back, lower back → lower-back, glutes and abductors → gluteal, hamstrings → hamstring, forearms → forearm. Chest, biceps, triceps, quadriceps, calves, adductors and neck keep their names.
- The dataset has no movement pattern. Derive push, pull, hinge, squat, carry or other with a small rules file, and let me correct it.
- Write short cues (set up, move, breathe, avoid; one sentence each) for the 40 most common gym exercises, including every exercise in the sample workout. Others show the dataset's instructions, shortened, until I edit them.
- Search by name or alias. Filter by muscle, equipment, movement pattern and compound or isolation.
- I can create an exercise and edit any exercise's muscles, cues, media and pinned note.

**Demos**, in this order of preference:

1. My own clip from the camera roll, copied into app storage, muted and looping.
2. A YouTube link I paste, with optional start and end seconds, played in the embedded player. Set the required app identity (HTTP Referer, through the WebView base URL) or playback fails with error 153. Keep the player at least 200 × 200 and put nothing on top of it. Offline, show the photos.
3. The dataset's start and end photos, cross-fading as a two-frame loop. Download them only for exercises I use, and cache them. The repository says the photos' copyright is unconfirmed, so keep them for personal use and list the source on an About screen.

Add a "Find a demo" button that opens a YouTube search for the exercise name.

**Workout cards**

- The Workouts tab lists my workouts as cards: name, focus, exercise count, estimated time, main muscles, and the days they are scheduled once Phase 3 exists.
- Opening a card shows the group rail. Collapsed rows show only the icon, name and "4 × 6" (or "4 × 6 each side", or "12, 10, 8" when sets differ).
- Tapping a row expands it in place, below the row: demo, front and back muscle map with main and secondary muscles named, the four cues, and the pinned note. Expand with a smooth animation, one row open at a time. Do not load media until a row opens.
- Builder: add, reorder and remove exercises; group and ungroup supersets; edit sets, reps, target weight and rest; duplicate or archive a workout.
- On first launch, offer a sample "Workout A" and let me start empty instead. Sample, all 4 × 6: Warm up (stairs, 5 min). Orange: DB chest press, goblet squat, DB lateral raise. Purple: DB row, DB deadlift, one-arm shoulder press (each side). Third group: chest dips, DB reverse fly, front dumbbell raise.

**Done when:** I can build a workout from scratch in airplane mode, see every exercise's sets and reps without expanding anything, and open any exercise to see its demo, muscles and tips.

## Phase 2: Logging, history and backup

- "Start workout" opens the same card in logging mode. Each set row shows the set number, last time's result ("50 × 6"), a weight stepper, a rep stepper and a completion circle. Values are prefilled from last time, or from the plan the first time.
- One tap completes a set, gives a light haptic and starts the rest timer. Steppers use the exercise's step size (default 5 lb or 2.5 kg). Tapping the number opens a number pad. Holding a stepper repeats.
- Swipe right on a set to duplicate it and left to delete it, with Undo. Also provide menu buttons for both.
- In a superset, completing a set moves the highlight to the next exercise in the group. Rest starts after the last one.
- While a workout is active, show it in the tab bar's bottom accessory on every tab, with the current exercise and rest time.
- The rest timer is calculated from timestamps, so it stays right in the background. Provide −15, +15 and Skip, and a local notification when rest ends.
- I can add, skip or swap an exercise and write notes, without changing the saved workout. At the end, offer "Update Workout A with these changes".
- Finishing shows duration, exercises completed, sets, total volume and new records. Discarding asks first. If a workout has been idle for 90 minutes, send one reminder to finish it.
- History: a month calendar with trained days marked, and a list. Each entry shows the date, workout, exercises completed or skipped, and every set with reps and weight. I can edit entries, change times and add a past workout.
- Exercise progress: a chart of best weight and estimated one-rep max over time, the list of past sets, and my records.
- One-rep max uses Epley, `weight × (1 + reps / 30)`; a single rep counts as the weight itself. Only count working sets of 12 reps or fewer. Records are heaviest weight, best estimated one-rep max, most reps at a weight, and highest set volume. Warm-up sets never count.
- Settings: lb or kg, with a per-exercise override; default rest; theme.
- Backup: export everything to one JSON file and restore from it. Restoring shows what the file contains and saves a safety copy first. Also export sets as CSV.

**Done when:** I can log a full workout one-handed, kill the app halfway and lose nothing, then see that workout in history and on the progress chart. A backup restored on a fresh install matches the original.

## Phase 3: Weekly schedule

- A Schedule screen shows Monday to Sunday. I assign one or more workouts to any day, and one workout to many days (Workout A on Monday, Wednesday and Friday; Workout B on Sunday). Setting for week start: Monday or Sunday.
- Today is the home tab. It has a week strip with done, planned, missed and rest days, then today's workout card, ready to start. On a rest day it shows the next workout and a "Train anyway" option.
- For a single week I can move, skip or add a workout without changing the repeating plan.
- A day counts as done when I finish any workout planned for it. "Missed" is calculated, never stored, and is worded kindly.
- Optional reminder at a time I choose on training days.

**Done when:** with the plan above, each day shows the right workout, a one-off move affects only that week, and changing the plan does not alter past weeks. Unit tests cover week boundaries, daylight saving changes and time zone travel.

## Phase 4: Instagram story export

- "Share" is available on today's workout, during a workout and after finishing.
- Render a dedicated story component, not a screenshot of the screen. The PNG must be **exactly 1080 × 1920**, on every device pixel ratio. Check the real output dimensions in code.
- Layout: day, workout name and exercise count at the top; the workout card with group rails in the middle; my own @handle at the bottom. Keep the top and bottom 250 px free of text, where Instagram draws its controls.
- Two formats:
  1. **Full story:** the card on one of four built-in backgrounds or on a photo I choose, with adjustable dimming.
  2. **Card only:** a transparent PNG of the card, sent as a sticker, so I can place and resize it over my own photo inside Instagram.
- Options: light or dark card (light by default); planned (empty circles) or completed (ticks); show or hide weights; show or hide the handle. Remember my last choices.
- Long workouts: tighten the rows first, then split into several numbered images. Text never goes below 26 px in the 1080 px image. Wait for fonts and photos to load before capturing.
- Buttons: "Instagram story" (direct), "Save image" and "More" (system share sheet).
- Direct sharing needs a Facebook App ID, passed as `source_application`. Read it from `EXPO_PUBLIC_FACEBOOK_APP_ID`. If it is missing or Instagram is not installed, hide the direct button and use the share sheet, which still works. Add `instagram-stories` to `LSApplicationQueriesSchemes` on iOS and the Instagram package query on Android. Give me short steps for creating the App ID.

**Done when:** a 3-exercise, a 10-exercise and a 20-exercise workout all export cleanly at 1080 × 1920, and I can post one to my story.

**This completes version 1. Stop and let me use it for a while before Phase 5.**

## Later phases

Do not build these early, and do not add empty screens or tables for them. Before each one, reread this list, write a short plan and ask me what to cut.

- **Phase 5, iPhone features:** a Live Activity on the lock screen and Dynamic Island showing the rest countdown and next set (`expo-widgets`); a home screen widget with today's workout; "Start today's workout" for Siri, Shortcuts, Spotlight and the Action button (`expo-app-intents`, which is alpha in SDK 58, so check its status and keep it isolated); home screen quick actions; Apple Health sync for workouts and heart rate; Bluetooth heart rate straps; lowering music when the timer sounds. Check whether AlarmKit is worth using for a rest alert that sounds in silent mode.
- **Phase 6, advanced logging:** drop, failure, AMRAP, rest-pause, myo-rep and cluster sets; giant sets; tempo; RPE and reps in reserve; targets by percentage of one-rep max or training max; left and right logged separately; body weight counted in volume for pull-ups and dips; plate calculator with my bars and plates; warm-up set generator; EMOM, Tabata, AMRAP and stopwatch timers; drag to reorder and regroup mid-workout; suggested swaps by muscle, pattern and equipment; voice logging with on-device speech recognition.
- **Phase 7, progress and body:** weekly working sets per muscle on a body heatmap, with editable volume targets; muscle recovery estimate; volume, muscle split and consistency charts; body weight with a smoothed trend (synced with Apple Health, and loggable through Siri), body fat and measurements; private progress photos behind Face ID, with pose tags, side-by-side comparison and a ghost overlay; streaks with freeze days, badges and personal challenges; recap cards; CSV import from Strong, Hevy and Jefit with a preview and duplicate check.
- **Phase 8, programs and coaching:** multi-week programs with deloads; quick-start templates by time and equipment; setup questions about goals, experience, injuries and equipment; gym profiles; rule-based weight and rep suggestions that explain their reason; fatigue and deload suggestions; daily readiness check-in; warm-up and cooldown suggestions; sharing a workout by QR code.
- **Phase 9, AI, food and cardio:** workouts from a written request; meals from a photo, text or voice, always editable before saving; saved recipes; barcode and food search; calorie and macro targets for training and rest days; water and supplements, with reminders; nutrition in the CSV and JSON exports; cardio machine logging; GPS runs, rides and walks. Try Apple's on-device model first: it is free, private, works offline and needs no key. Text and structured output need iOS 26, image input needs iOS 27, and both need an iPhone with Apple Intelligence. It must choose exercises from my library, and the app must validate its answer. If quality is too low, propose a cloud model with its cost and a safe key setup. Never put a key in the app bundle.
- **Parked unless I ask:** camera form checking and bar speed, guided video classes, friend feed and leaderboards, Oura, Whoop and Eight Sleep, connected gym machines and smart scales, built-in Spotify or Apple Music controls, cloud sync.

## Running it on my phone

Give me exact steps for my case, and check the current docs first:

- **With a Mac, free Apple ID:** build to the iPhone with Xcode. The app stops opening after 7 days and must be rebuilt, so remind me to export a backup. Rebuild over the installed app rather than deleting it, because deleting it erases my data. Free signing does not allow push notifications. If signing fails on the `aps-environment` entitlement, remove it with a small config plugin, because this app only uses local notifications.
- **Without a Mac, or to avoid the 7-day limit:** the Apple Developer Program ($99 a year) and an EAS cloud build.
- **Android, later:** a development build or APK installs directly, for free.

For daily use, give me a release build that runs without the development server.

Start now: save the spec, ask your two questions, then begin Phase 1.
