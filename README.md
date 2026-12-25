# Workout

[![CI](https://github.com/ShivDhage/workout-app/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/ShivDhage/workout-app/actions/workflows/ci.yml?query=branch%3Amain)
[![Tests](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FShivDhage%2Fworkout-app%2Fbadges%2Ftests.json)](https://github.com/ShivDhage/workout-app/actions/workflows/ci.yml?query=branch%3Amain)
[![Logic coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FShivDhage%2Fworkout-app%2Fbadges%2Fcoverage.json)](docs/CHECKS.md)
[![Build iPhone app](https://github.com/ShivDhage/workout-app/actions/workflows/ios-sideload.yml/badge.svg?branch=ipa%2Fbuild)](https://github.com/ShivDhage/workout-app/actions/workflows/ios-sideload.yml)

A workout planner and logger for iPhone that keeps everything on the phone. No account, no server, no ads.

<p align="center">
  <img src="docs/images/today.png" width="24%" alt="Today: the week, today's upper body workout and its exercises">
  <img src="docs/images/logging.png" width="24%" alt="Logging a bench press set, with last time's numbers and a rest timer">
  <img src="docs/images/progress.png" width="24%" alt="Progress: weekly goal, streak and training volume by week">
  <img src="docs/images/share.png" width="24%" alt="A workout as an image to share as an Instagram story">
</p>

<p align="center"><sub>Taken in the browser preview, with made-up workouts.</sub></p>

## Features

- **Plan:** build workouts with supersets and alternates, paste them in as text, or start a ready-made program. Give each
  one its days, with A and B weeks if you alternate.
- **Log:** one large set at a time, with last time's numbers, a suggested weight and a rest timer. Each set is saved the
  moment you tap it.
- **Learn:** 898 exercises with their target muscles, almost all with written instructions.
- **Progress:** records, streaks, weekly volume, muscle balance, body measurements and photos.
- **Beyond lifting:** cardio, meals and water, and a daily readiness check-in.
- **Share:** turn a workout into an image for an Instagram story.
- **Your data:** full backup and restore, CSV export, and history import from Strong, Hevy and Jefit.

## Status

A personal project, built for one person and in active development. The tests open every screen, but the parts that need
a real iPhone, such as the lock screen timer, widget, Apple Health and Siri, are
[not confirmed on a device yet](docs/PROGRESS.md#not-yet-checked-on-a-device). Android is planned: CI bundles its code,
but nobody has run it there.

## Built with

| Part       | Choice                                                         |
| ---------- | -------------------------------------------------------------- |
| App        | Expo SDK 58, React Native, Expo Router, React Compiler         |
| Language   | TypeScript in strict mode, Swift for the widget and Siri       |
| Storage    | SQLite on the phone                                            |
| Tests      | Jest and React Native Testing Library, on a real SQLite engine |
| Automation | GitHub Actions: [what each check is for](docs/CHECKS.md)       |

## Run it

You need [Node.js 26](https://nodejs.org) and, on the iPhone, [Expo Go](https://expo.dev/go) for SDK 58.

```bash
git clone https://github.com/ShivDhage/workout-app
cd workout-app
npm ci
npm start
```

Sign in to the same free Expo account on the computer (`npx expo login`) and in Expo Go, then scan the QR code. From WSL,
or when the phone cannot reach the computer, use `npm run phone`. The [setup guide](docs/SETUP.md) has the details,
including how to install the app without a Mac or a paid Apple account.

| Command          | What it does                                                         |
| ---------------- | -------------------------------------------------------------------- |
| `npm start`      | Development server for Expo Go on the same Wi-Fi                     |
| `npm run phone`  | The same through a public tunnel                                     |
| `npm test`       | Unit, database and screen tests                                      |
| `npm run verify` | Files, format, lint, types, tests and commit messages, before a push |

## Project layout

```
src/domain      calculations and parsers, with no React, database or clock
src/db          SQL: migrations, backup and one file per area
src/state       hooks between the screens and the database
src/app         screens and routes
src/components  workout and exercise pieces
src/ui          generic building blocks
src/platform    phone features behind small interfaces
```

## Documentation

- [Setup guide](docs/SETUP.md): Expo Go, installing on an iPhone, the Instagram button
- [Using the app](docs/GUIDE.md): text import, alternates, A and B weeks
- [Progress](docs/PROGRESS.md): what is built, and what is not yet tested on a phone
- [Automatic checks](docs/CHECKS.md) and [rules for changes](CLAUDE.md)
- [Original brief](docs/SPEC.md)

## Privacy

What you log is stored on the phone and is never sent to a server of this project, because there is none. The app goes
online only for YouTube videos, exercise photos, and online food search and barcodes. Speech is recognised on the phone
where iOS supports it; otherwise Apple's servers may do it.

## Credits

Exercises and photos come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense; the photos'
copyright is unconfirmed, so the app loads them for personal use and this repository does not contain them). Foods come
from USDA FoodData Central, by way of [tempo-food-db](https://www.npmjs.com/package/tempo-food-db), and online food search and barcodes from [Open Food Facts](https://world.openfoodfacts.org) (Open Database License).
The body map is [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) (MIT).
