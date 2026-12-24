# Progress

| Phase | Status |
| --- | --- |
| 1. Workout cards and exercise library | Built, waiting to be tried on the iPhone |
| 2. Logging, history and backup | Built, waiting to be tried on the iPhone |
| 3. Weekly schedule | Built, waiting to be tried on the iPhone |
| 4. Instagram story export | Built, waiting to be tried on the iPhone |

Phases 5 to 9 are in [SPEC.md](SPEC.md). Version 1 is phases 1 to 4.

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

## Visual polish

Done on every version 1 screen ([plan](plans/polish.md)), checked in the browser preview in dark and light at 375 and
402 points wide. The preview now has a bottom tab bar like the phone.

## Not yet checked on a device

Native tab bar and its bottom accessory, action sheets, swipes, drag to reorder, keep-awake, notifications, haptics,
photo and clip storage, YouTube playback, story image size, saving to Photos, Instagram sharing, backup files through
the Files app, VoiceOver and large text.
