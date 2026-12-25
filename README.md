<div align="center">

  <img src="docs/images/banner.png" alt="Workout: plan it, log it, see it add up">
  <br><br>

  <img src="https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo">
  <img src="https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React Native">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/Swift-F05138?style=for-the-badge&logo=swift&logoColor=white" alt="Swift">

  <h3>A workout planner and logger that keeps everything on your iPhone</h3>

[![CI](https://github.com/ShivDhage/workout-app/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/ShivDhage/workout-app/actions/workflows/ci.yml?query=branch%3Amain)
[![Tests](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FShivDhage%2Fworkout-app%2Fbadges%2Ftests.json)](https://github.com/ShivDhage/workout-app/actions/workflows/ci.yml?query=branch%3Amain)
[![Logic coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FShivDhage%2Fworkout-app%2Fbadges%2Fcoverage.json)](docs/CHECKS.md)

</div>

## 📋 Table of contents

1. 👋 [About](#-about)
2. 📸 [Screenshots](#-screenshots)
3. 🔋 [Features](#-features)
4. 🧱 [Tech stack](#-tech-stack)
5. 🚀 [Quick start](#-quick-start)
6. 📂 [Project structure](#-project-structure)
7. 📚 [Documentation](#-documentation)
8. 🔒 [Privacy](#-privacy)
9. 🙏 [Credits](#-credits)

## 👋 About

Workout plans your training week, logs every set and shows how you improve. It works offline and has no account, no
server and no ads.

> [!NOTE]
> A personal project, built for one person and in active development. The tests open every screen, but the parts that need
> a real iPhone, such as the lock screen timer, widget, Apple Health and Siri, are
> [not confirmed on a device yet](docs/PROGRESS.md#not-yet-checked-on-a-device). Android is planned: CI bundles its code,
> but nobody has run it there.

## 📸 Screenshots

<p align="center">
  <img src="docs/images/today.png" width="24%" alt="Today: the week, today's upper body workout and its exercises">
  <img src="docs/images/logging.png" width="24%" alt="Logging a bench press set, with last time's numbers and a rest timer">
  <img src="docs/images/progress.png" width="24%" alt="Progress: weekly goal, streak and training volume by week">
  <img src="docs/images/share.png" width="24%" alt="A workout as an image to share as an Instagram story">
</p>

<p align="center"><sub>Taken in the browser preview, with made-up workouts.</sub></p>

## 🔋 Features

- 📅 **Plan your week:** build workouts with supersets and alternates, paste them in as text, or start a ready-made
  program. Give each one its days, with A and B weeks if you alternate.
- ✅ **Log in a tap:** one large set at a time, with last time's numbers, a suggested weight and a rest timer. Each set is
  saved the moment you tap it.
- 💪 **Learn the moves:** 901 exercises with their target muscles, almost all with written instructions.
- 📈 **See progress:** records, streaks, weekly volume, muscle balance, body measurements and photos.
- 🏃 **Track more than lifting:** cardio, meals and water, and a daily readiness check-in.
- 🎨 **Share it:** turn a workout into an image for an Instagram story.
- 💾 **Own your data:** full backup and restore, CSV export, and history import from Strong, Hevy and Jefit.

## 🧱 Tech stack

| Part       | Choice                                                         |
| ---------- | -------------------------------------------------------------- |
| App        | Expo SDK 58, React Native, Expo Router, React Compiler         |
| Language   | TypeScript in strict mode, Swift for the widget and Siri       |
| Storage    | SQLite on the phone                                            |
| Tests      | Jest and React Native Testing Library, on a real SQLite engine |
| Automation | GitHub Actions: [what each check is for](docs/CHECKS.md)       |

## 🚀 Quick start

**You need**

- [Git](https://git-scm.com)
- [Node.js 26](https://nodejs.org)
- [Expo Go](https://expo.dev/go) for SDK 58 on the iPhone, and a free Expo account

**1. Get the code**

```bash
git clone https://github.com/ShivDhage/workout-app
cd workout-app
```

**2. Install**

```bash
npm ci
```

**3. Run**

```bash
npx expo login
npm start
```

Sign in to the same account in Expo Go, then scan the QR code with the iPhone camera. From WSL, or when the phone cannot
reach the computer, use `npm run phone` instead of `npm start`.

To keep the app on your phone without a Mac or a paid Apple account, follow the
[setup guide](docs/SETUP.md#install-it-as-its-own-app-free).

<details>
<summary><b>All commands</b></summary>

| Command          | What it does                                                         |
| ---------------- | -------------------------------------------------------------------- |
| `npm start`      | Development server for Expo Go on the same Wi-Fi                     |
| `npm run phone`  | The same through a public tunnel                                     |
| `npm test`       | Unit, database and screen tests                                      |
| `npm run verify` | Files, format, lint, types, tests and commit messages, before a push |

</details>

## 📂 Project structure

<details>
<summary><b>Where things live</b></summary>

```
src/domain      calculations and parsers, with no React, database or clock
src/db          SQL: migrations, backup and one file per area
src/state       hooks between the screens and the database
src/app         screens and routes
src/components  workout and exercise pieces
src/ui          generic building blocks
src/platform    phone features behind small interfaces
```

</details>

## 📚 Documentation

- [Setup guide](docs/SETUP.md): Expo Go, installing on an iPhone, the Instagram button
- [Using the app](docs/GUIDE.md): text import, alternates, A and B weeks
- [Progress](docs/PROGRESS.md): what is built, and what is not yet tested on a phone
- [Automatic checks](docs/CHECKS.md) and [rules for changes](CLAUDE.md)
- [Original brief](docs/SPEC.md)

## 🔒 Privacy

What you log is stored on the phone and is never sent to a server of this project, because there is none. The app goes
online only for YouTube videos, exercise photos, and online food search and barcodes. Speech is recognised on the phone
where iOS supports it; otherwise Apple's servers may do it.

## 🙏 Credits

Exercises and photos come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense; the photos'
copyright is unconfirmed, so the app loads them for personal use and this repository does not contain them), plus a few added by hand. Foods come
from USDA FoodData Central, by way of [tempo-food-db](https://www.npmjs.com/package/tempo-food-db), and online food search and barcodes from [Open Food Facts](https://world.openfoodfacts.org) (Open Database License).
The body map is [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) (MIT).
