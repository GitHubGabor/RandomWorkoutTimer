/*
 * storage.js
 * Versioned data model, LocalStorage persistence, JSON export/import, validation
 * and migrations. Audio files themselves live in IndexedDB (see mediaStore.js).
 *
 * Data version 2:
 *   data = { app, version, trainings: [Training], history: [...], settings: {...} }
 *   Training = { id, name, color, transitionSec, exercises: [Exercise] }
 *   Exercise = { id, name, description, color, workValue, workUnit, sets, reps,
 *                prepSec, intervals, metronome, media, voice }
 */
(function (RWT) {
  'use strict';

  const STORAGE_KEY = 'randomWorkoutTimer.data';
  const DATA_VERSION = 2;
  const APP_ID = 'RandomWorkoutTimer';

  const LIMITS = {
    workValue: [0, 600],
    sets: [0, 600],
    reps: [0, 600],
    interval: [0, 3600],
    prepSec: [0, 600],
    bpm: [20, 300],
    rate: [0.5, 2],
    volume: [0, 1],
    transitionSec: [0, 600],
  };
  const WORK_UNITS = ['seconds', 'minutes', 'hours'];
  const INTERVAL_KEYS = ['before', 'after', 'between', 'setRest'];
  const COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#64748b'];
  const LANGS = ['en', 'hu', 'de'];
  const THEMES = ['system', 'light', 'dark'];
  const AUDIO_SOURCES = ['none', 'file', 'url'];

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
      prepSec: 0,
      intervals: {
        before: { enabled: true, min: 9, max: 15 },
        after: { enabled: false, min: 9, max: 15 },
        between: { enabled: false, min: 9, max: 15 },
        setRest: { enabled: false, min: 30, max: 60 },
      },
      workExtra: { enabled: false, min: 3, max: 7 },
      metronome: { enabled: false, bpm: 60 },
      media: { audioSource: 'none', audioUrl: '', audioFileId: '', audioFileName: '', audioDuringWorkout: true, videoUrl: '' },
      voice: { announce: true, readDescription: false },
    }, overrides || {});
  }

  function createTraining(overrides) {
    return Object.assign({
      id: uid('tr'),
      name: '',
      color: COLORS[0],
      transitionSec: 0,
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
      voice: { uri: '', rate: 1 },
      sounds: { work: 'bell', rest: 'beep', finish: 'gong', volume: 0.9 },
      countdownBeeps: true,
      vibrate: true,
    };
  }

  function emptyData() {
    return { app: APP_ID, version: DATA_VERSION, trainings: [], history: [], settings: defaultSettings() };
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
      intervals: {},
    };
    const iv = obj(raw.intervals, where, 'intervals');
    INTERVAL_KEYS.forEach(function (k) {
      const src = obj(iv[k], where, 'intervals.' + k);
      const def = d.intervals[k];
      // min > max is allowed in saved drafts; such an exercise simply cannot be started.
      e.intervals[k] = {
        enabled: bool(src.enabled, where, 'intervals.' + k + '.enabled', def.enabled),
        min: num(src.min, where, 'intervals.' + k + '.min', LIMITS.interval, def.min, true),
        max: num(src.max, where, 'intervals.' + k + '.max', LIMITS.interval, def.max, true),
      };
    });
    const we = obj(raw.workExtra, where, 'workExtra');
    e.workExtra = {
      enabled: bool(we.enabled, where, 'workExtra.enabled', false),
      min: num(we.min, where, 'workExtra.min', LIMITS.interval, d.workExtra.min, true),
      max: num(we.max, where, 'workExtra.max', LIMITS.interval, d.workExtra.max, true),
    };
    const m = obj(raw.metronome, where, 'metronome');
    e.metronome = {
      enabled: bool(m.enabled, where, 'metronome.enabled', false),
      bpm: num(m.bpm, where, 'metronome.bpm', LIMITS.bpm, 60, false),
    };
    const md = obj(raw.media, where, 'media');
    e.media = {
      audioSource: oneOf(md.audioSource, AUDIO_SOURCES, where, 'media.audioSource', 'none'),
      audioUrl: str(md.audioUrl, where, 'media.audioUrl', ''),
      audioFileId: str(md.audioFileId, where, 'media.audioFileId', ''),
      audioFileName: str(md.audioFileName, where, 'media.audioFileName', ''),
      audioDuringWorkout: bool(md.audioDuringWorkout, where, 'media.audioDuringWorkout', true),
      videoUrl: str(md.videoUrl, where, 'media.videoUrl', ''),
    };
    const v = obj(raw.voice, where, 'voice');
    e.voice = {
      announce: bool(v.announce, where, 'voice.announce', true),
      readDescription: bool(v.readDescription, where, 'voice.readDescription', false),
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
      transitionSec: num(raw.transitionSec, where, 'transitionSec', LIMITS.transitionSec, 0, true),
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

  function normalizeSettings(raw) {
    const s = obj(raw, 'Settings', 'settings');
    const d = defaultSettings();
    const v = obj(s.voice, 'Settings', 'voice');
    const so = obj(s.sounds, 'Settings', 'sounds');
    const soundId = function (x, fb) { return typeof x === 'string' && /^[a-z0-9-]{1,20}$/.test(x) ? x : fb; };
    return {
      theme: THEMES.indexOf(s.theme) !== -1 ? s.theme : d.theme,
      lang: LANGS.indexOf(s.lang) !== -1 ? s.lang : '',
      voice: {
        uri: typeof v.uri === 'string' ? v.uri : '',
        rate: num(v.rate, 'Settings', 'voice.rate', LIMITS.rate, 1, false),
      },
      sounds: {
        work: soundId(so.work, d.sounds.work),
        rest: soundId(so.rest, d.sounds.rest),
        finish: soundId(so.finish, d.sounds.finish),
        volume: num(so.volume, 'Settings', 'sounds.volume', LIMITS.volume, d.sounds.volume, false),
      },
      countdownBeeps: bool(s.countdownBeeps, 'Settings', 'countdownBeeps', true),
      vibrate: bool(s.vibrate, 'Settings', 'vibrate', true),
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
    return { app: APP_ID, version: DATA_VERSION, trainings: trainings, history: history, settings: normalizeSettings(data.settings) };
  }

  // ---------- LocalStorage ----------
  let storageAvailable = true;
  let memoryCopy = null;

  function load() {
    let text = null;
    try { text = window.localStorage.getItem(STORAGE_KEY); } catch (e) { storageAvailable = false; text = memoryCopy; }
    if (!text) return { data: emptyData(), error: null, fresh: true };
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

  /** Audio files are not exported (they can be large); their references are cleared. */
  function exportJSON(data) {
    const copy = JSON.parse(JSON.stringify({ app: APP_ID, version: DATA_VERSION, exportedAt: nowIso(), trainings: data.trainings, history: data.history, settings: data.settings }));
    copy.trainings.forEach(function (t) {
      t.exercises.forEach(function (e) {
        if (e.media.audioSource === 'file') e.media.audioSource = 'none';
        e.media.audioFileId = '';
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
    WORK_UNITS: WORK_UNITS,
    INTERVAL_KEYS: INTERVAL_KEYS,
    COLORS: COLORS,
    LANGS: LANGS,
    uid: uid,
    createExercise: createExercise,
    createTraining: createTraining,
    defaultSettings: defaultSettings,
    emptyData: emptyData,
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
