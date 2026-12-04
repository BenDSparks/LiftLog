# Lift Log

A personal workout tracker for iPhone, in the spirit of Hevy. It's a static web app (no build step, no backend) hosted on GitHub Pages and installed to the home screen.

## Features

- Exercise library: 873 exercises, with search and filters by muscle, equipment and level
- Exercise detail: an animated demo (ExerciseDB GIF, or the bundled photos as a fallback), step-by-step instructions, target muscles and a YouTube form-video link
- Routines: exercises with sets × reps × lbs, a rest timer per exercise, and reordering. Includes two optional starter routines
- Workout mode: check off sets, see last time's numbers, a rest timer with a beep, and an option to update the routine with today's numbers when you finish
- History: past workouts, time, sets, volume and your best lift for each exercise
- Backup: export and import a JSON file (through the iOS share sheet: save it to Files or iCloud Drive)
- Offline: a service worker caches the app, the photos and every GIF you've viewed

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

- Exercise list, instructions and photos: [free-exercise-db](https://github.com/yuhonas/free-exercise-db), public domain (Unlicense). The photos are combined into two-frame WebP animations in `img/`.
- Animated demos: [ExerciseDB](https://exercisedb.dev) free V1 API. The GIFs are © Gym visual (gymvisual.com). They're loaded from ExerciseDB's servers when you view an exercise and aren't stored in this repo. The free API is rate-limited, so the app caches the GIF it picks for each exercise. You can turn GIFs off in Backup → Animated demos. If the API address changes, set the new base URL in the browser console:
  `localStorage.setItem('liftlog.gifbase', JSON.stringify('https://new-host/api/v1'))`
