# Plan: redesign and phases 5 to 9

Owner's request, 2026-12-24: build the whole app and bring the look up to the best fitness apps. Built without
stopping between phases. Parked items in the spec stay parked.

## Look

- Near-black surfaces in three steps (background, panel, control). No outlines on panels; depth comes from tone.
- One action colour (raspberry). Orange, violet and teal carry data only, checked for colour blindness on both themes.
- Every workout has its own cover: a two-stop gradient with the body figure lighting up the muscles it trains.
- Condensed numerals carry the page; labels are small and quiet.
- Logging shows one set at a time, with large controls. Finished sets shrink to a line.
- Progress is a dashboard: week goal, volume, muscles, consistency, records.
- Motion: panels rise once, rings fill, ticks spring. All of it is off when Reduce Motion is on.
- The share card keeps its approved style.

## Order

Look, then 6, 7, 8 and 9, then 5. Phase 5 comes last because it is the native part: it must not stop Expo Go opening.

## Rules for native parts

- Anything Expo Go lacks sits behind `src/platform` and is loaded only when the module exists.
- A feature that cannot run says so on its own screen, once, and nothing else changes.
- No keys in the app. No paid service.
- Health and the App Group are requested, and a second build leaves them out in case signing refuses them.
