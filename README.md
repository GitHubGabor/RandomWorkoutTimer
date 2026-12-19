# Random Workout Timer

A Hungarian user guide is in **SUGO.md**.

A workout timer with random rest intervals, built with plain HTML5, CSS3 and vanilla JavaScript (ES6+). It has no frameworks and no build step, and it works offline once installed. It runs on iPhone, Android and desktop.

## Words used in the app

| Level | English | Magyar | Deutsch |
|---|---|---|---|
| The whole session (several exercises) | Training | Edzés | Training |
| One movement, e.g. Jumping Jack | Exercise | Gyakorlat | Übung |
| One block of repetitions | Set | Sorozat | Satz |
| One movement done once | Repetition | Ismétlés | Wiederholung |

Phases: **PREPARE** (teal), **GET READY** (amber), **WORK** (red), **REST** (blue), **NEXT EXERCISE** (violet), **COMPLETED** (green).

## Run it

**Quick test:** double-click `index.html`. Everything works from `file://` except offline mode, which needs a web server.

**Local server** (needed for offline mode, YouTube and installing as an app):

```bash
cd RandomWorkout
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

- `cd` moves into the folder.
- `python3 -m http.server 8080` starts a small web server on port 8080. Stop it with `Ctrl+C`.

## Install on a phone (offline app)

Phones only install web apps from an **https** address, so put the folder on a free static host first. GitHub Pages, Netlify and Cloudflare Pages all work. Upload the folder as it is; there's nothing to build.

- **iPhone (Safari):** open the address, then Share → **Add to Home Screen**.
- **Android (Chrome):** open the address, then menu → **Install app**. The Settings dialog also shows an **Install app** button.

After the first visit the app works without internet. `sw.js` caches all its files. Audio files you add from your phone are stored on the phone in IndexedDB.

**Updating:** when you change any file, raise `VERSION` in `sw.js` (for example `rwt-v2.0.1`). Phones then download the new version on their next visit.

## Folder structure

```
RandomWorkout/
├── index.html            Planning + Workout layouts, Settings and confirm dialogs
├── manifest.webmanifest  App name, icons, colours (for "install app")
├── sw.js                 Service worker: offline cache
├── css/style.css         All styles; light/dark colours are CSS variables at the top
├── assets/icons/         App icons (SVG + PNG for Android and iPhone)
├── js/
│   ├── i18n.js           All texts in English, Hungarian and German
│   ├── storage.js        Data model (version 2), LocalStorage, export/import, validation, migrations
│   ├── statistics.js     Duration estimates, time formatting, history
│   ├── intervalManager.js Random numbers and the ordered list of phases
│   ├── timerEngine.js    Deadline-based timer: start / pause / resume / skip / stop, no drift
│   ├── audioManager.js   10 generated sounds, metronome, audio/video/Spotify players
│   ├── voiceManager.js   Speech in the chosen language; tells the timer when reading ends
│   ├── mediaStore.js     Audio files and recordings in IndexedDB
│   ├── workoutManager.js Trainings and exercises: create, edit, copy, delete, reorder, validate, autosave
│   ├── navigation.js     Switches between #plan and #workout
│   ├── planningView.js   Planning screen: training tiles, exercise list, editor, recording, history
│   ├── workoutView.js    Workout screen: big timer, sounds, voice, music, summary
│   ├── settingsView.js   Settings dialog: theme, voice, sounds, install, data
│   └── app.js            Start-up, theme, language picker, dialogs, offline registration
└── tests/core.test.js    Automated tests of the timer logic (Node.js)
```

Every file adds itself to one global object, `window.RWT`, and `app.js` starts everything last. They're plain scripts rather than ES modules, so the app also runs from `file://`.

## How the timer works

For each exercise:

```
[NEXT EXERCISE pause]  (training setting, from the 2nd exercise on, default 0 = off)
[PREPARE]              (set time; if "read the description" is ticked, it waits until the voice finishes)
then for every repetition:
[GET READY] → WORK (+ random extra) → [REST after] → [REST between, not after the last repetition]
→ [SET BREAK, after the last repetition of each set except the last set]
```

- **Random extra work time** (for holds): work = work time + a random min–max seconds, drawn again for every repetition.
- **Chaining trainings:** "Then continue with" on a training starts the chosen training right after it (A → B → C). Loops are stopped automatically.

- Each random rest picks one whole number between its min and max (both included) when it begins.
- Every phase has a **deadline** (an end time). The next phase starts from that deadline, so the timer never drifts.
- **Pause** keeps the exact remaining time. **Resume** continues it and never picks a new random value.
- **Skip** works only on waiting phases (PREPARE, GET READY, REST, NEXT EXERCISE).

### Estimated duration

```
N = sets × repetitions        W = work time in seconds (+ extra min / max)
Before: N rests   After: N rests   Between: max(N − 1, 0) rests   Set break: sets − 1
min = N×(W + extra min) + preparation + Σ(count × min)
max = N×(W + extra max) + preparation + Σ(count × max)
```

When the description is read aloud, the preparation time is estimated from the text length and the speech rate.

## Sounds, voice and music

- **Sounds** are generated by the browser, so there are no sound files and they work offline. The 13 sounds are beep, bell, boxing bell, gong, drum, horn, whistle, chime, clap, air horn, buzzer, triangle and wood block. Choose them in Settings for *work starts*, *rest starts* and *training finished*. The 3-2-1 beeps and vibration (Android only) can be turned on or off there too.
- **Mobile:** sound is unlocked on the first tap. On iPhone with iOS 17 or later, sounds also play when the silent switch is on. The screen stays on during a training.
- **Voice:** the app uses voices installed on the device, in the language picked in the top bar. On iPhone you can add more voices under Settings → Accessibility → Spoken Content → Voices.
- **Music:** each exercise can use a file from your device (music, voice memos, recordings), a recording made in the app, or a link (MP3… or Spotify). Spotify plays in its own player, needs internet and a Spotify login for full tracks, and the timer can't control it.

## Data

- Settings and trainings are saved automatically in LocalStorage (key `randomWorkoutTimer.data`). Audio files are saved in IndexedDB.
- Data from version 1 (the old "workouts" list) is upgraded automatically into a training called "Training A".
- **Settings → Export / Import JSON** moves trainings to another device. Audio files aren't included.
- Logging in with 2FA and syncing between devices is planned for later. It needs a server.

## Tests

```bash
node tests/core.test.js .
```

This checks the duration estimates (06:00–09:00 and 05:51–08:45), the phase order, pause/resume, several exercises in a row, PREPARE waiting for the voice, import validation and the upgrade from version 1.
