# Progress

| Phase                                 | Status                                       |
| ------------------------------------- | -------------------------------------------- |
| 1. Workout cards and exercise library | Built, waiting to be tried on the iPhone     |
| 2. Logging, history and backup        | Built, waiting to be tried on the iPhone     |
| 3. Weekly schedule                    | Built, waiting to be tried on the iPhone     |
| 4. Instagram story export             | Built, waiting to be tried on the iPhone     |
| 5. iPhone extras                      | Built, native parts untested until installed |
| 6. Advanced logging                   | Built, waiting to be tried on the iPhone     |
| 7. Progress, body and photos          | Built, waiting to be tried on the iPhone     |
| 8. Programs and coaching              | Built, waiting to be tried on the iPhone     |
| 9. Food, water, cardio and requests   | Built, waiting to be tried on the iPhone     |

Plan and design notes: [plans/full-app.md](plans/full-app.md). Version 1 was phases 1 to 4.

## Parked, not built

Cloud sync, friend feed and leaderboards, camera form checking and bar speed, guided classes, Oura, Whoop and Eight
Sleep, Bluetooth gym machines and scales, Spotify and Apple Music controls.

## Phase 5 choices

- The lock screen timer is a small Swift extension (`targets/widget`) fed by a local module (`modules/lock-screen`).
  `expo-widgets` reads its layout from an App Group, which a Sideloadly install with a free Apple ID may not get.
- The home screen widget does use the App Group. Without it, it offers to start today's workout and shows no plan.
- `WorkoutActivityAttributes.swift` exists twice on purpose and a test keeps the copies the same.
- The build makes `Workout.ipa`, and `Workout-basic.ipa` without the widget extension and Apple Health.

## Changed from the spec

- SDK 58 (59 is in beta; stable is planned for early January 2027, and the App Store Expo Go stays on 58 until then).
- Node 26 LTS, set in `.nvmrc`.
- Held below the newest release:
  - React Native, Reanimated, Worklets, Gesture Handler, SVG, view-shot and WebView stay at the versions SDK 58 and
    Expo Go are built with.
  - React and react-native-web stay at the versions SDK 58 specifies.
  - ESLint 9: the React and import plugins in `eslint-config-expo` do not support 10.
  - TypeScript 6.0: `typescript-eslint` does not support 7.
- Tried in Expo Go and installed by sideloading, because there is no Mac.
- `docs.expo.dev` was unreachable for the agent CLI, so APIs were checked against the installed type definitions.

## Added after version 1

- Import workouts from pasted text, including a whole written plan.
- Alternate exercises per planned exercise, switchable on the card, while editing and mid-workout.
- Alternating A and B weeks in the schedule (a small part of phase 8).
- A more compact share card with its own title band. Before a workout it has no circles; a logged workout can be
  shared as "Workout done" with ticks. Exercises are grouped in colored blocks of two or three; supersets are labelled.
- Exercises with no sets or reps given show no numbers.

## Fixed after the first full review

- A typed number is handed over on the next touch, when the app goes away and when the field closes (`src/ui/drafts.ts`).
- Swapping mid-workout keeps the sets already ticked and can be undone.
- "Last time" and weight suggestions follow the same place in the same workout, and borrow from another workout only
  when its reps fit the plan.
- The weekly goal follows each week's own plan, so A and B weeks can differ. A changed goal leaves past weeks alone.
- Dates on screen come from `useToday()`, which moves on at midnight.
- The store reruns only the queries that read what a write changed, and a tick writes only its own rows.
- A restore keeps a dated copy first, can be undone, and refuses a file with parts missing.
- An unfinished run is saved, continued or discarded before another can start.
- Portions, counts and "no ..." in typed meals and workout requests.

## Tests

`__tests__/screens` opens the real routes on a real SQLite database, with only the phone's own features stood in for
(`jest.setup.js`). `touch` in `__tests__/support/app.tsx` taps the way iPhone does, leaving an open text field open.
React Native Testing Library was installed with npm, because the Expo installer could not reach its server.

## Visual polish

Done on every version 1 screen ([plan](plans/polish.md)), checked in the browser preview in dark and light at 375 and
402 points wide. The preview now has a bottom tab bar like the phone.

## Not yet checked on a device

Lock screen timer, Dynamic Island, widget, Siri and Shortcuts, app icon menu, Apple Health, heart-rate straps, voice,
barcode and code scanning, GPS with the screen locked, meal photos and the on-device model, online food search.

Native tab bar and its bottom accessory, action sheets, swipes, drag to reorder, keep-awake, notifications, haptics,
photo and clip storage, YouTube playback, story image size, saving to Photos, Instagram sharing, backup files through
the Files app, VoiceOver and large text.
