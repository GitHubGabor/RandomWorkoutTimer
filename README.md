# Random Workout Timer

A Hungarian user guide is in **SUGO.md**.

A workout timer with random work time and random rests, built with plain HTML5, CSS3 and vanilla JavaScript (ES6+). It has no frameworks and no build step, and it works offline once installed. It runs on iPhone, Android and desktop.

## Words used in the app

| Level | English | Magyar | Deutsch |
|---|---|---|---|
| The whole session (several exercises) | Training | Edzés | Training |
| One movement, e.g. Jumping Jack | Exercise | Gyakorlat | Übung |
| One block of repetitions | Set | Sorozat | Satz |
| One movement done once | Repetition | Ismétlés | Wiederholung |

Phases: **PREPARE** (teal), **WORK** (red), **REST** (blue), **SET BREAK** (dark cyan), **COMPLETED** (green).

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

**Updating:** when you change any file, raise `VERSION` in `sw.js` (for example `rwt-v3.0.1`). Phones then download the new version on their next visit.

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
│   ├── defaultPlan.js    The training plan a brand-new install starts with
│   ├── storage.js        Data model (version 4), LocalStorage, export/import, validation, migrations
│   ├── statistics.js     Duration estimates, time formatting, history
│   ├── intervalManager.js Random numbers and the ordered list of phases
│   ├── timerEngine.js    Deadline-based timer: start / pause / resume / skip / stop, no drift
│   ├── audioManager.js   10 generated sounds, metronome, audio/video/Spotify players
│   ├── voiceManager.js   Speech in the chosen language; tells the timer when reading ends
│   ├── mediaStore.js     Audio files, recordings and videos in IndexedDB
│   ├── workoutManager.js Trainings and exercises: create, edit, copy, delete, reorder, validate, autosave
│   ├── navigation.js     Switches between #plan and #workout
│   ├── planningView.js   Planning screen: training tiles, exercise list, editor, recording, history
│   ├── workoutView.js    Workout screen: big timer, Next button, sounds, voice, music, video, summary
│   ├── settingsView.js   Settings dialog: theme, sound, voice, metronome, new-exercise defaults, sounds, install, data
│   └── app.js            Start-up, theme, language picker, dialogs, offline registration
└── tests/core.test.js    Automated tests of the timer logic (Node.js)
```

Every file adds itself to one global object, `window.RWT`, and `app.js` starts everything last. They're plain scripts rather than ES modules, so the app also runs from `file://`.

## How the timer works

For each exercise:

```
[PREPARE]  fixed pause before the exercise (also the first). The voice reads here,
           and the work waits until it finishes.
then for every repetition:
WORK (+ random work time) → [random REST, only between two repetitions inside a set]
→ [SET BREAK, fixed, after the last repetition of each set except the last set]
```

- **The work never overlaps the voice.** PREPARE and SET BREAK last until the reading ends. Without a set break, a LISTEN phase appears while the name is read before the next set.
- **‹ / ›** go to the start of the previous / next exercise. Skipped exercises don't count as done; an exercise that starts again counts from zero.
- **Unfinished training:** the current exercise is saved, and Planning offers to continue from its start.
- **Random work time** (for holds): work = work time + a random min–max seconds, drawn again for every repetition.
- **Random rest**: never before the first or after the last repetition of a set, and never added to the set break.
- **Chaining trainings:** "Then continue with" on a training starts the chosen training right after it (A → B → C). Loops are stopped automatically.
- Each random value is a whole number between its min and max (both included).
- Every phase has a **deadline** (an end time). The next phase starts from that deadline, so the timer never drifts.
- **Pause** keeps the exact remaining time. **Resume** continues it and never picks a new random value.
- **Next: …** jumps one step forward (work, rest or exercise). Its label shows what comes next. A skipped repetition counts as done.
- **First install:** `js/defaultPlan.js` is loaded only when the browser has no saved data. Saved data is never replaced. Older data (version 1 to 3) is migrated. Since version 4 voice and metronome are global settings. From version 1 and 2: the old "between repetitions" rest becomes the random rest, an enabled "between sets" rest becomes the fixed set break (its min), and the training's "pause before the next exercise" is added to each later exercise's preparation time.

### Estimated duration

```
N = sets × repetitions        W = work time in seconds (+ extra min / max)
Random rests: sets × (repetitions − 1)        Set breaks: sets − 1
min = preparation + N×(W + extra min) + rests × rest min + set breaks × set break
max = preparation + N×(W + extra max) + rests × rest max + set breaks × set break
```

When the description is read aloud, the preparation time is estimated from the text length and the speech rate.

## Sounds, voice and music

- **Sounds** are generated by the browser, so there are no sound files and they work offline. The 13 sounds are beep, bell, boxing bell, gong, drum, horn, whistle, chime, clap, air horn, buzzer, triangle and wood block. Choose them in Settings for *work starts*, *rest starts* and *training finished*. The 3-2-1 beeps and vibration (Android only) can be turned on or off there too.
- **Mobile:** sound is unlocked on the first tap. On iPhone with iOS 17 or later, sounds also play when the silent switch is on. The screen stays on during a training.
- **One switch** in Settings ("Sound during the training") silences voice, metronome, signals and beeps. Voice and metronome settings apply to every exercise.
- **Metronome:** 20–300 BPM, only during WORK; every n-th beat (1–60) sounds different, 1 = all the same.
- **Voice:** the app uses a voice of the language picked in the top bar (hu-HU for Hungarian), in Chrome, Edge, Firefox and Safari. If the device has none, it stays silent instead of reading with a foreign voice, and shows how to add one: Windows: Settings → Time & language → Speech → Add voices. Android: Text-to-speech settings → Google speech services → Install voice data. iPhone: Settings → Accessibility → Spoken Content → Voices.
- **Video:** each exercise can have a YouTube/Vimeo link or a video file from the device (stored in IndexedDB, works offline). On the workout screen it plays muted by default, so your own music can play underneath; the 🔇/🔊 button turns its sound on. Beeps and voice play over it.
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
