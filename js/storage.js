/*
 * storage.js
 * Versioned data model, LocalStorage persistence, JSON export/import, validation
 * and migrations. Audio files themselves live in IndexedDB (see mediaStore.js).
 *
 * Data version 4:
 *   data = { app, version, trainings: [Training], history: [...], settings: {...}, resume }
 *   resume = null or the training that was left unfinished (see normalizeResume)
 *   Training = { id, name, color, nextTrainingId, exercises: [Exercise] }
 *   Exercise = { id, name, description, color, workValue, workUnit, sets, reps,
 *                prepSec       fixed pause before the exercise (the name is spoken)
 *                setRestSec    fixed rest between two sets
 *                workExtra     random extra seconds added to every repetition's work
 *                repRest       random rest between two repetitions inside a set
 *                media (audio + video) }
 *   Voice and metronome are global: settings.sound (master switch), settings.voice,
 *   settings.metronome.
 */
(function (RWT) {
  'use strict';

  const STORAGE_KEY = 'randomWorkoutTimer.data';
  const DATA_VERSION = 4;
  const APP_ID = 'RandomWorkoutTimer';

  const LIMITS = {
    workValue: [0, 600],
    sets: [0, 600],
    reps: [0, 600],
    interval: [0, 3600],
    prepSec: [0, 600],
    setRestSec: [0, 3600],
    bpm: [20, 300],
    accent: [1, 60],
    rate: [0.5, 2],
    volume: [0, 1],
  };
  const WORK_UNITS = ['seconds', 'minutes', 'hours'];
  const RANGE_KEYS = ['workExtra', 'repRest']; // the two random timers
  const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#64748b'];
  const LANGS = ['en', 'hu', 'de'];
  const THEMES = ['system', 'light', 'dark'];
  const AUDIO_SOURCES = ['none', 'file', 'url'];
  const VIDEO_SOURCES = ['none', 'file', 'url'];

  const DAY_MS = 24 * 60 * 60 * 1000;
  const BACKUP_DAYS = 30; // remind when the last export is this old
  const SNOOZE_DAYS = 7;  // "Later" on the reminder

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function nowIso() { return new Date().toISOString(); }

  function createExercise(overrides) {
    return Object.assign({
      id: uid('ex'),
      name: '',
      description: '',
      color: COLORS[5],
      workValue: 3,
      workUnit: 'seconds',
      sets: 3,
      reps: 10,
      prepSec: 10,
      setRestSec: 30,
      workExtra: { enabled: false, min: 3, max: 7 },
      repRest: { enabled: false, min: 3, max: 8 },
      media: {
        audioSource: 'none', audioUrl: '', audioFileId: '', audioFileName: '', audioDuringWorkout: true,
        videoSource: 'none', videoUrl: '', videoFileId: '', videoFileName: '',
      },
    }, overrides || {});
  }

  function createTraining(overrides) {
    return Object.assign({
      id: uid('tr'),
      name: '',
      color: COLORS[0],
      nextTrainingId: '',
      exercises: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }, overrides || {});
  }

  function defaultSettings() {
    return {
      theme: 'system',
      lang: '',               // '' = pick from the browser language on first start
      sound: true,            // master switch: off = the app makes no sound during a training
      voice: { uri: '', rate: 1, nameFirstSet: true, nameEverySet: true, readDescription: true, announceRest: true, announceNext: true },
      metronome: { enabled: true, bpm: 60, accent: 4 }, // every accent-th beat sounds different; 1 = all the same
      sounds: { work: 'bell', rest: 'beep', finish: 'gong', volume: 0.9 },
      countdownBeeps: true,
      vibrate: true,
      // default switches for a new exercise
      template: { workExtra: false, repRest: false },
      // backup reminder: ISO times ('' = not set yet)
      backup: { countFrom: '', snoozedUntil: '' },
    };
  }

  function emptyData() {
    return { app: APP_ID, version: DATA_VERSION, trainings: [], history: [], settings: defaultSettings(), resume: null };
  }

  // ---------- validation helpers (throw readable errors) ----------
  function fail(where, msg) { throw new Error(where + ': ' + msg); }
  function str(v, where, name, fallback) {
    if (v === undefined || v === null) return fallback;
    if (typeof v !== 'string') fail(where, '"' + name + '" must be text.');
    return v;
  }
  function num(v, where, name, range, fallback, integer) {
    if (v === undefined || v === null) return fallback;
    if (typeof v !== 'number' || !Number.isFinite(v)) fail(where, '"' + name + '" must be a number.');
    if (integer && !Number.isInteger(v)) fail(where, '"' + name + '" must be a whole number.');
    if (v < range[0] || v > range[1]) fail(where, '"' + name + '" must be between ' + range[0] + ' and ' + range[1] + '.');
    return v;
  }
  function bool(v, where, name, fallback) {
    if (v === undefined || v === null) return fallback;
    if (typeof v !== 'boolean') fail(where, '"' + name + '" must be true or false.');
    return v;
  }
  function obj(v, where, name) {
    if (v === undefined || v === null) return {};
    if (typeof v !== 'object' || Array.isArray(v)) fail(where, '"' + name + '" must be an object.');
    return v;
  }
  function oneOf(v, list, where, name, fallback) {
    v = str(v, where, name, fallback);
    if (list.indexOf(v) === -1) fail(where, '"' + name + '" must be one of: ' + list.join(', ') + '.');
    return v;
  }
  function color(v, where, name, fallback) {
    v = str(v, where, name, fallback);
    if (!/^#[0-9a-f]{6}$/i.test(v)) fail(where, '"' + name + '" must be a colour like #3b82f6.');
    return v.toLowerCase();
  }

  function normalizeExercise(raw, where) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(where, 'must be an object.');
    const d = createExercise();
    const e = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : d.id,
      name: str(raw.name, where, 'name', ''),
      description: str(raw.description, where, 'description', ''),
      color: color(raw.color, where, 'color', d.color),
      workValue: num(raw.workValue, where, 'workValue', LIMITS.workValue, d.workValue, false),
      workUnit: oneOf(raw.workUnit, WORK_UNITS, where, 'workUnit', d.workUnit),
      sets: num(raw.sets, where, 'sets', LIMITS.sets, d.sets, true),
      reps: num(raw.reps, where, 'reps', LIMITS.reps, d.reps, true),
      prepSec: num(raw.prepSec, where, 'prepSec', LIMITS.prepSec, 0, true),
      setRestSec: num(raw.setRestSec, where, 'setRestSec', LIMITS.setRestSec, 0, true),
    };
    RANGE_KEYS.forEach(function (k) {
      const src = obj(raw[k], where, k);
      // min > max is allowed in saved drafts; such an exercise simply cannot be started.
      e[k] = {
        enabled: bool(src.enabled, where, k + '.enabled', false),
        min: num(src.min, where, k + '.min', LIMITS.interval, d[k].min, true),
        max: num(src.max, where, k + '.max', LIMITS.interval, d[k].max, true),
      };
    });
    const md = obj(raw.media, where, 'media');
    e.media = {
      audioSource: oneOf(md.audioSource, AUDIO_SOURCES, where, 'media.audioSource', 'none'),
      audioUrl: str(md.audioUrl, where, 'media.audioUrl', ''),
      audioFileId: str(md.audioFileId, where, 'media.audioFileId', ''),
      audioFileName: str(md.audioFileName, where, 'media.audioFileName', ''),
      audioDuringWorkout: bool(md.audioDuringWorkout, where, 'media.audioDuringWorkout', true),
      videoSource: oneOf(md.videoSource, VIDEO_SOURCES, where, 'media.videoSource', 'none'),
      videoUrl: str(md.videoUrl, where, 'media.videoUrl', ''),
      videoFileId: str(md.videoFileId, where, 'media.videoFileId', ''),
      videoFileName: str(md.videoFileName, where, 'media.videoFileName', ''),
    };
    return e;
  }

  function normalizeTraining(raw, where) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(where, 'must be an object.');
    if (!Array.isArray(raw.exercises)) fail(where, 'has no "exercises" list.');
    const d = createTraining();
    const seen = {};
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : d.id,
      name: str(raw.name, where, 'name', ''),
      color: color(raw.color, where, 'color', d.color),
      nextTrainingId: typeof raw.nextTrainingId === 'string' ? raw.nextTrainingId : '',
      exercises: raw.exercises.map(function (x, i) {
        const e = normalizeExercise(x, where + ', exercise #' + (i + 1));
        if (seen[e.id]) e.id = uid('ex');
        seen[e.id] = true;
        return e;
      }),
      createdAt: str(raw.createdAt, where, 'createdAt', d.createdAt),
      updatedAt: str(raw.updatedAt, where, 'updatedAt', d.updatedAt),
    };
  }

  function normalizeHistoryItem(raw, where) {
    if (!raw || typeof raw !== 'object') fail(where, 'must be an object.');
    return {
      id: typeof raw.id === 'string' ? raw.id : uid('h'),
      title: str(raw.title, where, 'title', ''),
      color: typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : '',
      completedAt: str(raw.completedAt, where, 'completedAt', nowIso()),
      durationSec: num(raw.durationSec, where, 'durationSec', [0, 1e9], 0, false),
      status: str(raw.status, where, 'status', 'completed'),
      completedReps: num(raw.completedReps, where, 'completedReps', [0, 1e9], 0, false),
      totalReps: num(raw.totalReps, where, 'totalReps', [0, 1e9], 0, false),
    };
  }

  /**
   * The unfinished training: { trainingId, exerciseId (continue from its start),
   * done: { exerciseId: completed repetitions }, elapsedMs }. Anything odd → null.
   */
  function normalizeResume(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.trainingId !== 'string' || typeof raw.exerciseId !== 'string') return null;
    const done = {};
    if (raw.done && typeof raw.done === 'object') {
      Object.keys(raw.done).forEach(function (id) {
        if (Number.isInteger(raw.done[id]) && raw.done[id] > 0) done[id] = raw.done[id];
      });
    }
    return {
      trainingId: raw.trainingId,
      exerciseId: raw.exerciseId,
      done: done,
      elapsedMs: Number.isFinite(raw.elapsedMs) && raw.elapsedMs > 0 ? raw.elapsedMs : 0,
    };
  }

  function normalizeSettings(raw) {
    const s = obj(raw, 'Settings', 'settings');
    const d = defaultSettings();
    const v = obj(s.voice, 'Settings', 'voice');
    const so = obj(s.sounds, 'Settings', 'sounds');
    const tp = obj(s.template, 'Settings', 'template');
    const m = obj(s.metronome, 'Settings', 'metronome');
    const b = obj(s.backup, 'Settings', 'backup');
    const isoTime = function (x) { return typeof x === 'string' && !isNaN(Date.parse(x)) ? x : ''; };
    const voiceFlag = function (k) { return bool(v[k], 'Settings', 'voice.' + k, d.voice[k]); };
    const soundId = function (x, fb) { return typeof x === 'string' && /^[a-z0-9-]{1,20}$/.test(x) ? x : fb; };
    return {
      theme: THEMES.indexOf(s.theme) !== -1 ? s.theme : d.theme,
      lang: LANGS.indexOf(s.lang) !== -1 ? s.lang : '',
      sound: bool(s.sound, 'Settings', 'sound', true),
      voice: {
        uri: typeof v.uri === 'string' ? v.uri : '',
        rate: num(v.rate, 'Settings', 'voice.rate', LIMITS.rate, 1, false),
        nameFirstSet: voiceFlag('nameFirstSet'),
        nameEverySet: voiceFlag('nameEverySet'),
        readDescription: voiceFlag('readDescription'),
        announceRest: voiceFlag('announceRest'),
        announceNext: voiceFlag('announceNext'),
      },
      metronome: {
        enabled: bool(m.enabled, 'Settings', 'metronome.enabled', d.metronome.enabled),
        bpm: num(m.bpm, 'Settings', 'metronome.bpm', LIMITS.bpm, d.metronome.bpm, false),
        accent: num(m.accent, 'Settings', 'metronome.accent', LIMITS.accent, d.metronome.accent, true),
      },
      sounds: {
        work: soundId(so.work, d.sounds.work),
        rest: soundId(so.rest, d.sounds.rest),
        finish: soundId(so.finish, d.sounds.finish),
        volume: num(so.volume, 'Settings', 'sounds.volume', LIMITS.volume, d.sounds.volume, false),
      },
      countdownBeeps: bool(s.countdownBeeps, 'Settings', 'countdownBeeps', true),
      vibrate: bool(s.vibrate, 'Settings', 'vibrate', true),
      template: {
        workExtra: bool(tp.workExtra, 'Settings', 'template.workExtra', false),
        repRest: bool(tp.repRest, 'Settings', 'template.repRest', false),
      },
      backup: { countFrom: isoTime(b.countFrom), snoozedUntil: isoTime(b.snoozedUntil) },
    };
  }

  /** Migrations: key = current version of the data, value = upgrade to the next version. */
  const MIGRATIONS = {
    // v0: a bare array of workouts (before versioning)
    0: function (data) {
      const workouts = Array.isArray(data) ? data : (data && data.workouts) || [];
      return { app: APP_ID, version: 1, workouts: workouts, history: [], settings: { transitionSec: 0 } };
    },
    // v1 → v2: "workouts" become the exercises of one training; rounds → sets;
    // workout name and voice settings move to their new places.
    1: function (data) {
      const old = Array.isArray(data.workouts) ? data.workouts : [];
      let voice = { uri: '', rate: 1 };
      const exercises = old.map(function (w, i) {
        if (!w || typeof w !== 'object') return w; // validateData will report it
        const v = w.voice || {};
        if (i === 0 && typeof v.voiceURI === 'string') voice = { uri: v.voiceURI, rate: typeof v.rate === 'number' ? v.rate : 1 };
        const name = typeof w.exerciseName === 'string' && w.exerciseName.trim() ? w.exerciseName : (w.workoutName || '');
        let desc = typeof w.description === 'string' ? w.description : '';
        if (w.workoutName && w.exerciseName && w.workoutName !== w.exerciseName && desc.indexOf(w.workoutName) === -1) {
          desc = desc ? w.workoutName + '\n' + desc : w.workoutName;
        }
        const media = w.media || {};
        return {
          id: w.id,
          name: name,
          description: desc,
          color: COLORS[(i + 5) % COLORS.length],
          workValue: w.workValue,
          workUnit: w.workUnit,
          sets: w.rounds,
          reps: w.reps,
          prepSec: 0,
          intervals: w.intervals,
          metronome: w.metronome,
          media: {
            audioSource: media.audioUrl ? 'url' : 'none',
            audioUrl: media.audioUrl || '',
            audioDuringWorkout: media.audioDuringWorkout !== undefined ? !!media.audioDuringWorkout : true,
            videoUrl: media.videoUrl || '',
          },
          voice: { announce: v.enabled !== false, readDescription: !!v.speakDescription },
        };
      });
      const transition = data.settings && typeof data.settings.transitionSec === 'number' ? data.settings.transitionSec : 0;
      const trainings = exercises.length ? [createTraining({ name: 'Training A', exercises: exercises, transitionSec: transition })] : [];
      const settings = defaultSettings();
      settings.voice = voice;
      return { app: APP_ID, version: 2, trainings: trainings, history: data.history || [], settings: settings };
    },
    // v2 → v3: four random rests become two random timers + fixed rests.
    //   workExtra stays (random work time), intervals.between → repRest,
    //   intervals.setRest (if on) → fixed setRestSec (its min),
    //   the training's pause before the next exercise is added to prepSec,
    //   voice.announce → name read at the start of the 1st set, videoUrl → videoSource 'url'.
    2: function (data) {
      const isObj = function (x) { return x && typeof x === 'object' && !Array.isArray(x); };
      (Array.isArray(data.trainings) ? data.trainings : []).forEach(function (tr) {
        if (!isObj(tr) || !Array.isArray(tr.exercises)) return;
        const gap = typeof tr.transitionSec === 'number' && tr.transitionSec > 0 ? Math.round(tr.transitionSec) : 0;
        delete tr.transitionSec;
        tr.exercises.forEach(function (e, i) {
          if (!isObj(e)) return; // validateData will report it
          const iv = isObj(e.intervals) ? e.intervals : {};
          const between = isObj(iv.between) ? iv.between : null;
          if (between) e.repRest = { enabled: between.enabled, min: between.min, max: between.max };
          const sr = isObj(iv.setRest) ? iv.setRest : null;
          e.setRestSec = sr && sr.enabled === true && typeof sr.min === 'number' ? Math.min(Math.max(Math.round(sr.min), 0), LIMITS.setRestSec[1]) : 0;
          delete e.intervals;
          if (gap && i > 0) {
            const p = typeof e.prepSec === 'number' ? e.prepSec : 0;
            e.prepSec = Math.min(p + gap, LIMITS.prepSec[1]);
          }
          if (isObj(e.voice)) {
            e.voice.nameFirstSet = e.voice.announce !== false;
            e.voice.nameEverySet = false;
            delete e.voice.announce;
          }
          if (isObj(e.media)) e.media.videoSource = typeof e.media.videoUrl === 'string' && e.media.videoUrl.trim() ? 'url' : 'none';
        });
      });
      data.version = 3;
      return data;
    },
    // v3 → v4: voice and metronome become global settings (they start with their
    // defaults); the switches of the single exercises are dropped.
    3: function (data) {
      (Array.isArray(data.trainings) ? data.trainings : []).forEach(function (tr) {
        if (!tr || !Array.isArray(tr.exercises)) return;
        tr.exercises.forEach(function (e) {
          if (!e || typeof e !== 'object') return; // validateData will report it
          delete e.voice;
          delete e.metronome;
        });
      });
      data.version = 4;
      return data;
    },
  };

  function migrate(data) {
    let version = data && typeof data.version === 'number' ? data.version : 0;
    if (version > DATA_VERSION) throw new Error('This file was made by a newer version of the app (data version ' + version + ').');
    while (version < DATA_VERSION) {
      data = MIGRATIONS[version](data);
      version = data.version;
    }
    return data;
  }

  function validateData(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('The file does not contain workout data.');
    if (!Array.isArray(data.trainings)) throw new Error('The file has no "trainings" list.');
    const seen = {};
    const trainings = data.trainings.map(function (t, i) {
      const clean = normalizeTraining(t, 'Training #' + (i + 1));
      if (seen[clean.id]) clean.id = uid('tr');
      seen[clean.id] = true;
      return clean;
    });
    const history = Array.isArray(data.history)
      ? data.history.map(function (h, i) { return normalizeHistoryItem(h, 'History item #' + (i + 1)); })
      : [];
    return { app: APP_ID, version: DATA_VERSION, trainings: trainings, history: history, settings: normalizeSettings(data.settings), resume: normalizeResume(data.resume) };
  }

  /** First install: the bundled default plan (js/defaultPlan.js), or an empty app. */
  function firstInstallData() {
    if (!RWT.DEFAULT_PLAN) return emptyData();
    try {
      const d = validateData(migrate(JSON.parse(JSON.stringify(RWT.DEFAULT_PLAN))));
      d.history = [];
      d.settings.voice.uri = '';
      return d;
    } catch (e) {
      return emptyData();
    }
  }

  /** True when the last export (or the start of counting) is 30 days old and "Later" has run out. */
  function backupDue(backup, nowMs) {
    const from = Date.parse(backup.countFrom);
    if (isNaN(from) || nowMs - from < BACKUP_DAYS * DAY_MS) return false;
    const until = Date.parse(backup.snoozedUntil);
    return isNaN(until) || nowMs >= until;
  }

  // ---------- LocalStorage ----------
  let storageAvailable = true;
  let memoryCopy = null;

  function load() {
    let text = null;
    try { text = window.localStorage.getItem(STORAGE_KEY); } catch (e) { storageAvailable = false; text = memoryCopy; }
    if (!text) {
      const first = firstInstallData();
      save(first); // later starts load the saved copy, never the default again
      return { data: first, error: null, fresh: true };
    }
    try {
      return { data: validateData(migrate(JSON.parse(text))), error: null, fresh: false };
    } catch (e) {
      try { window.localStorage.setItem(STORAGE_KEY + '.corrupt', text); } catch (_) { /* ignore */ }
      return { data: emptyData(), error: e.message, fresh: true };
    }
  }

  function save(data) {
    const text = JSON.stringify(data);
    memoryCopy = text;
    if (!storageAvailable) return false;
    try { window.localStorage.setItem(STORAGE_KEY, text); return true; } catch (e) { storageAvailable = false; return false; }
  }

  function clearAll() {
    memoryCopy = null;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(STORAGE_KEY + '.corrupt');
    } catch (e) { /* ignore */ }
  }

  /** Audio and video files are not exported (they can be large); their references are cleared. */
  function exportJSON(data) {
    const copy = JSON.parse(JSON.stringify({ app: APP_ID, version: DATA_VERSION, exportedAt: nowIso(), trainings: data.trainings, history: data.history, settings: data.settings }));
    copy.trainings.forEach(function (t) {
      t.exercises.forEach(function (e) {
        if (e.media.audioSource === 'file') e.media.audioSource = 'none';
        e.media.audioFileId = '';
        if (e.media.videoSource === 'file') e.media.videoSource = 'none';
        e.media.videoFileId = '';
      });
    });
    return JSON.stringify(copy, null, 2);
  }

  function parseImport(text) {
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) { throw new Error('The file is not valid JSON.'); }
    if (parsed && !Array.isArray(parsed) && parsed.app !== undefined && parsed.app !== APP_ID) {
      throw new Error('This JSON file was not exported from Random Workout Timer.');
    }
    return validateData(migrate(parsed));
  }

  RWT.storage = {
    STORAGE_KEY: STORAGE_KEY,
    DATA_VERSION: DATA_VERSION,
    LIMITS: LIMITS,
    DAY_MS: DAY_MS,
    BACKUP_DAYS: BACKUP_DAYS,
    SNOOZE_DAYS: SNOOZE_DAYS,
    backupDue: backupDue,
    WORK_UNITS: WORK_UNITS,
    RANGE_KEYS: RANGE_KEYS,
    COLORS: COLORS,
    LANGS: LANGS,
    uid: uid,
    createExercise: createExercise,
    createTraining: createTraining,
    defaultSettings: defaultSettings,
    emptyData: emptyData,
    firstInstallData: firstInstallData,
    normalizeExercise: normalizeExercise,
    validateData: validateData,
    migrate: migrate,
    load: load,
    save: save,
    clearAll: clearAll,
    exportJSON: exportJSON,
    parseImport: parseImport,
    isPersistent: function () { return storageAvailable; },
  };
})((window.RWT = window.RWT || {}));
