# Plan: visual polish

Every version 1 screen, brought to App Store quality. No features added or removed, and the story export keeps its look.

## Direction

Keep what is already ours: near-black plum surfaces, raspberry accent, Barlow Condensed for names and numbers, and the
coloured rail that joins a superset. The one bold moment is the workout hero, which uses the story export's sunset
gradient, so the app and the shared image look like one product. Everything else stays quiet.

## Foundations (`src/ui`)

- Theme: a hairline border colour, a raised surface, a danger colour. Radii 22 (panel), 16 (button), 12 (inner), continuous.
- `Press`: every tappable surface shrinks slightly when held; off with Reduce Motion.
- `Header`: eyebrow, title, subtitle, round icon buttons on the right.
- `ListGroup` and `ListRow`: icon tile, title, detail, value or chevron, hairline separators.
- `Segmented` for two or three exclusive options. `Choice` chips stay for longer lists. `SwitchRow` for on and off.
- `Stats`: number tiles. `Empty`: icon, one line, one action.
- One icon family, 24-unit grid, 2-unit round strokes, all drawn in `icon.tsx`.
- Web only: content clears the floating tab bar and is capped at a readable width.

## Screens

| Screen                  | Change                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------- |
| Today                   | Date eyebrow, week strip in one panel, hero with Start inside, then the rail            |
| Workouts                | Cards with group-colour stripe, facts, muscles and scheduled days; + in the header      |
| Workout                 | Same hero, Share and Edit side by side                                                  |
| Active workout          | Fixed header with timer and progress bar, icon actions in one row, rest bar that drains |
| Summary                 | Tick, four stat tiles, records with trophies                                            |
| History                 | Filled days in the calendar, list with date tiles                                       |
| Exercises               | Search field with icon, filter button beside it, grouped rows                           |
| Exercise, progress      | Stat tiles for records, chart with rounded ends, cleaner set list                       |
| Schedule                | One panel of days, one panel for this week, reminder as a switch                        |
| Settings, backup, about | Grouped lists                                                                           |
| Share                   | Preview on a stage, background swatches, two clear actions                              |

## Checks

Type check, lint, tests, exports, and a walkthrough of the development build with no console errors, in dark and light,
at 375 and 430 points wide.
