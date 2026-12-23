# Workout

A phone-first workout app for one person. iPhone first, built with Expo so Android can follow. No account, no server.

- [Spec](docs/SPEC.md) · [Progress](docs/PROGRESS.md) · [Phase 1 plan](docs/plans/phase-1.md) · [Phases 2 to 4 plan](docs/plans/phases-2-4.md)

## First time on your Windows PC

Install [Git](https://git-scm.com/download/win) and [Node.js 26 LTS](https://nodejs.org) (if you have an older Node, install 26 over it), then in PowerShell:

```powershell
git clone https://github.com/ShivDhage/workout-app
cd workout-app
git switch phase-1
npm install
```

To get newer changes later, run `git pull` and `npm install` in that folder.

## Try it with Expo Go (quickest)

1. Install **Expo Go** from the App Store.
2. Put the iPhone and the PC on the same Wi-Fi.
3. Run `npm start` and scan the QR code with the iPhone camera.

If it will not connect, allow Node.js through Windows Firewall, or run `npm start -- --tunnel`.

The PC has to stay on. Data in Expo Go is separate from data in the installed app below.

## Install it as its own app (free)

1. On GitHub: **Actions → Build iPhone app**. Open the latest successful run and download `Workout-ipa`, then unzip it.
   To build again from the latest code: `git push origin phase-1:ipa/build`. (The **Run workflow** button appears once this
   branch is merged into `main`.)
2. Install [Sideloadly](https://sideloadly.io) with the iTunes and iCloud versions its site links to.
3. Plug in the iPhone, drag `Workout.ipa` into Sideloadly, enter your Apple ID and press Start.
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

| Command | What it does |
| --- | --- |
| `npm start` | Development server for Expo Go |
| `npm test` | Unit and database tests |
| `npm run typecheck` / `npm run lint` | Checks |
| `npm run library -- path/to/exercises.json` | Rebuild the bundled exercise library |
