# Workout

A phone-first workout app for one person. iPhone first, built with Expo so Android can follow. No account, no server.

- [Original spec](docs/SPEC.md) · [Progress](docs/PROGRESS.md) · [Rules for changes](CLAUDE.md) · [Automatic checks](docs/CHECKS.md)

## First time on your Windows PC

Install [Git](https://git-scm.com/download/win) and [Node.js 26 LTS](https://nodejs.org) (if you have an older Node, install 26 over it), then in PowerShell:

```powershell
git clone https://github.com/ShivDhage/workout-app
cd workout-app
npm ci
```

To get newer changes later, run `git pull` and `npm ci` in that folder.

## Try it with Expo Go (quickest)

1. Make a free account at [expo.dev/signup](https://expo.dev/signup). On the computer, in the project folder, run
   `npx expo login`.
2. Install **Expo Go** from the App Store and sign in with the **same account** (account icon, top right). An iPhone will
   not open the project without this.
3. Run `npm run phone` and scan the QR code with the iPhone camera.

`npm run phone` goes through a public tunnel, so it works from WSL and across networks. It is slower to load, and its
random address can be opened by anyone who has it, so stop it with Ctrl+C when you are done.

`npm start` is faster, but the phone must reach the computer directly over the same Wi-Fi. From Windows PowerShell, allow
Node.js through the firewall when asked. From WSL it does not work by default, because WSL has its own private network.
On Windows 11 22H2 or newer you can change that once:

1. Put this in `C:\Users\<you>\.wslconfig`:

   ```ini
   [wsl2]
   networkingMode=mirrored
   ```

2. In PowerShell as administrator:

   ```powershell
   New-NetFirewallHyperVRule -Name Expo -DisplayName Expo -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 8081
   wsl --shutdown
   ```

The computer has to stay on. Data in Expo Go is separate from data in the installed app below, so keep the workouts you
care about in the installed app. To move them, export a backup in one and restore it in the other.

Each Expo Go version runs one Expo SDK. When the App Store version moves to SDK 59, planned for early January 2027, it
stops opening this SDK 58 project. Export a backup before then, and turn off automatic updates for Expo Go.

### npm messages

`deprecated` lines during `npm ci` are notices about the tools' own dependencies, not errors. Do not run
`npm audit fix --force`: it swaps Expo for an old version. If `git pull` complains about `package-lock.json`, run
`git restore package.json package-lock.json` and pull again.

## Import workouts from text

Workouts, then **Import from text**. Paste one exercise per line, such as `Floor press [2][9-11]` or
`Sled push 3 x 4, then 1 x 4+`. A longer written plan can be pasted whole: each section of exercises under a `##` or `###`
heading becomes a workout, other sections are left out, and remarks are kept as notes on the exercise. Check the
preview before importing; tap any exercise to change what it matched.

## Alternate exercises

Open an exercise in a workout, or its sets and reps while editing, to add alternates for a move you cannot do yet and
to switch which one is in use. The one in use shows on the card, in logging and on the share card. History is kept for
each exercise separately. Import picks them up from lines such as `Bench dips or shrugs` and
`(until you can, do floor dips 2 x 9)`.

## A and B weeks

On the weekly schedule, switch **Repeats** to **A and B weeks**, say which one this week is, then give each week its
days.

## Install it as its own app (free)

1. On GitHub: **Actions → Build iPhone app**. Open the latest successful run and download `Workout-ipa`, then unzip it.
   To build again from the latest code: `git push origin main:ipa/build`, or press **Run workflow** there.
2. Install [Sideloadly](https://sideloadly.io) with the iTunes and iCloud versions its site links to.
3. Plug in the iPhone, drag `Workout.ipa` into Sideloadly, enter your Apple ID and press Start. Keep app extensions if it
   asks: they are the lock screen timer and the widget. If signing or opening fails, use `Workout-basic.ipa`, which
   leaves out those and Apple Health.
4. On the iPhone: **Settings → Privacy & Security → Developer Mode** on (it restarts), then
   **Settings → General → VPN & Device Management** and trust your Apple ID.

Limits of a free Apple ID: the app stops opening after 7 days until it is signed again. Sideloadly can refresh it
automatically while the PC is on. Install over the old app and **never delete it**, because deleting erases your data.
Now and then, save a backup with **Settings → Backup and export** and keep the file outside the app.

## The Instagram story button

The direct button needs a Meta (Facebook) App ID and the installed app. It is hidden in Expo Go and without an ID;
**Save image** and **More** work either way.

1. Sign in at [developers.facebook.com/apps](https://developers.facebook.com/apps) and choose **Create app**. Give it any
   name and your email. If it asks for a use case or type, pick **Other**, then **Business**. You do not need to publish it.
2. Copy the **App ID** shown in the app's dashboard. Do not copy the app secret; this app never needs it.
3. In GitHub, open [Actions variables](https://github.com/ShivDhage/workout-app/settings/variables/actions), add a
   repository variable named `FACEBOOK_APP_ID` with that number, then build the app again.

## Commands

| Command                                     | What it does                                                         |
| ------------------------------------------- | -------------------------------------------------------------------- |
| `npm run phone`                             | Development server for Expo Go, through a tunnel (use this from WSL) |
| `npm start`                                 | Development server for Expo Go on the same Wi-Fi                     |
| `npm test`                                  | Unit, database and screen tests                                      |
| `npm run verify`                            | Every check that runs here: files, format, lint, types, tests        |
| `npm run library -- path/to/exercises.json` | Rebuild the bundled exercise library                                 |
