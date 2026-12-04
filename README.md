# Lift Log

A personal workout tracker for iPhone, in the spirit of Hevy. It's a static web app (no build step, no backend) hosted on GitHub Pages and installed to the home screen.

## Features

- Exercise library: 1,324 exercises, with search, equipment chips (Bodyweight is selected first) and a body-part filter. Your filter choice is remembered
- Exercise detail: an animated demo GIF for every exercise, step-by-step instructions, target and secondary muscles, rep records and a YouTube form-video link
- Routines: exercises with sets × reps × lbs, a rest timer per exercise, and reordering. Includes two optional starter routines
- Workout mode: check off sets, see last time's numbers, a rest timer with a beep, and an option to update the routine with today's numbers when you finish
- History: a month calendar, a weekly streak, past workouts you can edit (sets, exercises, date, duration, notes), records and progress charts
- Timed sets (with a countdown or stopwatch) and distance-and-time sets, chosen per exercise
- Set types: warm-up (W), drop set (D) and to-failure (F). Warm-ups don't count toward records or volume
- Routine folders and duplicating routines; supersets; notes on each exercise; custom exercises
- Body: weight log and body measurements (waist, chest, hips, arm, thigh, calf, neck, body fat %), with charts
- Backup: export and import a JSON file (through the iOS share sheet: save it to Files or iCloud Drive)
- Offline: a service worker caches the app and every image and GIF you've viewed

## Deploy to GitHub Pages

1. Create a new repository on GitHub (for example `lift-log`). It can be public or private, but the Pages site is public either way.
2. Push these files:
   ```
   git init
   git add .
   git commit -m "Lift Log"
   git branch -M main
   git remote add origin https://github.com/<you>/lift-log.git
   git push -u origin main
   ```
3. In the repo, open Settings → Pages → Build and deployment. Set Source to "Deploy from a branch", choose `main` and `/ (root)`, then save.
4. After a minute the site is live at `https://<you>.github.io/lift-log/`.

## Install on iPhone

Open the URL in Safari, then tap Share → Add to Home Screen. Always open it from that icon: home-screen apps keep their data more reliably than a Safari tab does.

## Data and privacy

- Routines and workouts are stored in the browser's localStorage on your phone only. Nothing is sent to a server, and there's no login.
- People who visit your Pages URL get an empty app. They can't see your data.
- Export a backup now and then. If Safari's website data is cleared or you get a new phone, use Import to restore.

## Updating the app

Edit the files and push. Then bump `VERSION` in `sw.js` (for example `v1` → `v2`) so installed copies pick up the new files. Close and reopen the app on your phone, and you may need to reopen it a second time.

## Credits and licenses

- Exercise data (names, body parts, equipment, targets, instructions): [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset), MIT License. A trimmed English-only copy is in `exercises.json`.
- Exercise images and animations: **© Gym visual — https://gymvisual.com/**. That repository redistributes them at 180×180 with Gym visual's permission. Lift Log doesn't copy them into this repo: it loads them at runtime from that repository, pinned to one commit, and shows the attribution with every demo. If you ever share or publish Lift Log beyond personal use, check [Gym visual's terms](https://gymvisual.com/content/3-terms-and-conditions-of-use).
- `legacy.json` maps the original exercise IDs (from free-exercise-db, public domain) to names, so routines and history from the first version are moved over to the new list automatically.
