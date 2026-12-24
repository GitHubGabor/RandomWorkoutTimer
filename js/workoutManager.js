/*
 * workoutManager.js
 * Owns the configuration data: trainings and their exercises (create, edit,
 * duplicate, delete, reorder), validation, settings and automatic saving.
 * It has no knowledge of the timer.
 */
(function (RWT) {
  'use strict';

  let data = null;
  let saveTimer = null;
  const listeners = [];
  const t = function (k, p) { return RWT.i18n.t(k, p); };

  function init(loaded) {
    data = loaded;
    startBackupCount();
  }

  function notify(reason, id) {
    listeners.forEach(function (fn) { fn(reason, id); });
  }

  /** Debounced autosave (typing does not write on every key press). */
  function scheduleSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flush, 300);
  }

  function flush() {
    window.clearTimeout(saveTimer);
    saveTimer = null;
    const ok = RWT.storage.save(data);
    notify(ok ? 'saved' : 'save-failed');
  }

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function moveIn(list, i, delta) {
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return false;
    list.splice(j, 0, list.splice(i, 1)[0]);
    return true;
  }

  // ---------- trainings ----------
  function trainings() { return data.trainings; }
  function getTraining(id) { return data.trainings.find(function (x) { return x.id === id; }) || null; }

  function createTraining() {
    const n = data.trainings.length + 1;
    const tr = RWT.storage.createTraining({
      name: t('def.training', { n: n }),
      color: RWT.storage.COLORS[(n - 1) % RWT.storage.COLORS.length],
    });
    data.trainings.push(tr);
    flush();
    notify('created', tr.id);
    return tr;
  }

  function duplicateTraining(id) {
    const src = getTraining(id);
    if (!src) return null;
    const copy = clone(src);
    copy.id = RWT.storage.uid('tr');
    copy.name = src.name + ' (2)';
    copy.exercises.forEach(function (e) { e.id = RWT.storage.uid('ex'); });
    copy.createdAt = copy.updatedAt = new Date().toISOString();
    data.trainings.splice(data.trainings.indexOf(src) + 1, 0, copy);
    flush();
    notify('created', copy.id);
    return copy;
  }

  function removeTraining(id) {
    const i = data.trainings.findIndex(function (x) { return x.id === id; });
    if (i === -1) return;
    data.trainings.splice(i, 1);
    data.trainings.forEach(function (x) { if (x.nextTrainingId === id) x.nextTrainingId = ''; });
    flush();
    notify('removed', id);
  }

  function moveTraining(id, delta) {
    if (moveIn(data.trainings, data.trainings.findIndex(function (x) { return x.id === id; }), delta)) {
      flush();
      notify('reordered', id);
    }
  }

  function updateTraining(id, key, value) {
    const tr = getTraining(id);
    if (!tr) return;
    tr[key] = value;
    tr.updatedAt = new Date().toISOString();
    scheduleSave();
    notify('training-updated', id);
  }

  /** The training followed by its "then continue with" trainings (no loops). */
  function chain(id) {
    const out = [];
    let tr = getTraining(id);
    while (tr && out.indexOf(tr) === -1) {
      out.push(tr);
      tr = tr.nextTrainingId ? getTraining(tr.nextTrainingId) : null;
    }
    return out;
  }

  /** Exercises of a whole chain, each marked with its training. */
  function chainEntries(id) {
    const list = [];
    chain(id).forEach(function (tr) {
      tr.exercises.forEach(function (e, i) {
        const c = clone(e);
        c._trainingName = tr.name;
        c._trainingColor = tr.color;
        list.push(c);
      });
    });
    return list;
  }

  // ---------- exercises ----------
  function findExercise(id) {
    for (let i = 0; i < data.trainings.length; i++) {
      const tr = data.trainings[i];
      const ex = tr.exercises.find(function (e) { return e.id === id; });
      if (ex) return { training: tr, exercise: ex };
    }
    return null;
  }
  function getExercise(id) { const f = findExercise(id); return f ? f.exercise : null; }

  function createExercise(trainingId) {
    const tr = getTraining(trainingId);
    if (!tr) return null;
    const n = tr.exercises.length + 1;
    const ex = RWT.storage.createExercise({
      name: t('def.exercise', { n: n }),
      color: RWT.storage.COLORS[(n + 4) % RWT.storage.COLORS.length],
    });
    const tpl = data.settings.template || {};
    ex.workExtra.enabled = !!tpl.workExtra;
    ex.repRest.enabled = !!tpl.repRest;
    tr.exercises.push(ex);
    flush();
    notify('created', ex.id);
    return ex;
  }

  function duplicateExercise(id) {
    const f = findExercise(id);
    if (!f) return null;
    const copy = clone(f.exercise);
    copy.id = RWT.storage.uid('ex');
    copy.name = f.exercise.name + ' (2)';
    f.training.exercises.splice(f.training.exercises.indexOf(f.exercise) + 1, 0, copy);
    flush();
    notify('created', copy.id);
    return copy;
  }

  /** Add a copy of any saved exercise (from any training) to the end of a training. */
  function copyExerciseTo(trainingId, sourceId) {
    const tr = getTraining(trainingId);
    const src = getExercise(sourceId);
    if (!tr || !src) return null;
    const copy = clone(src);
    copy.id = RWT.storage.uid('ex');
    tr.exercises.push(copy);
    tr.updatedAt = new Date().toISOString();
    flush();
    notify('created', copy.id);
    return copy;
  }

  /** Every exercise of every training (for the "add existing exercise" list). */
  function allExercises() {
    const out = [];
    data.trainings.forEach(function (tr) {
      tr.exercises.forEach(function (e) { out.push({ training: tr, exercise: e }); });
    });
    return out;
  }

  function removeExercise(id) {
    const f = findExercise(id);
    if (!f) return;
    f.training.exercises.splice(f.training.exercises.indexOf(f.exercise), 1);
    flush();
    notify('removed', id);
  }

  function moveExercise(id, delta) {
    const f = findExercise(id);
    if (f && moveIn(f.training.exercises, f.training.exercises.indexOf(f.exercise), delta)) {
      flush();
      notify('reordered', id);
    }
  }

  /** Drag and drop: put the exercise at position `to` (0-based) in its training. */
  function moveExerciseTo(id, to) {
    const f = findExercise(id);
    if (!f) return;
    const list = f.training.exercises;
    const from = list.indexOf(f.exercise);
    to = Math.max(0, Math.min(list.length - 1, to));
    if (from === to) return;
    list.splice(to, 0, list.splice(from, 1)[0]);
    f.training.updatedAt = new Date().toISOString();
    flush();
    notify('reordered', id);
  }

  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }

  function setPath(obj, path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce(function (o, k) { return o[k]; }, obj)[last] = value;
  }

  /** Update one exercise field, e.g. updateExercise(id, 'repRest.min', 5). */
  function updateExercise(id, path, value) {
    const f = findExercise(id);
    if (!f) return;
    setPath(f.exercise, path, value);
    f.training.updatedAt = new Date().toISOString();
    scheduleSave();
    notify('updated', id);
  }

  /**
   * Validation. Returns { fields: {path: message}, startErrors: [..], canStart }.
   * Drafts with errors are still saved; they just cannot be started.
   */
  function validate(ex) {
    const fields = {};
    const start = [];
    if (!ex.name.trim()) fields.name = t('v.nameReq');
    RWT.storage.RANGE_KEYS.forEach(function (k) {
      if (ex[k].enabled && ex[k].min > ex[k].max) fields[k + '.min'] = t('v.minMax');
    });
    if (RWT.statistics.workSeconds(ex) <= 0) start.push(t('v.work'));
    if ((ex.sets | 0) <= 0) start.push(t('v.sets'));
    if ((ex.reps | 0) <= 0) start.push(t('v.reps'));
    Object.keys(fields).forEach(function (k) { start.push(fields[k]); });
    return { fields: fields, startErrors: start, canStart: start.length === 0 };
  }

  // ---------- settings ----------
  function settings() { return data.settings; }
  function setSetting(path, value) {
    setPath(data.settings, path, value);
    scheduleSave();
    notify('settings', path);
  }

  // ---------- unfinished training ----------
  /** The unfinished training (see storage.normalizeResume), or null. */
  function setResume(resume) {
    if (!resume && !data.resume) return;
    data.resume = resume;
    flush();
    notify('resume');
  }

  // ---------- backup reminder ----------
  /** The 30 days start with the first run of the app, and again after every export. */
  function startBackupCount(again) {
    const b = data.settings.backup;
    if (b.countFrom && !again) return;
    b.countFrom = new Date().toISOString();
    b.snoozedUntil = '';
    flush();
    notify('settings', 'backup');
  }

  function snoozeBackup() {
    setSetting('backup.snoozedUntil', new Date(Date.now() + RWT.storage.SNOOZE_DAYS * RWT.storage.DAY_MS).toISOString());
  }

  /** Ids of every audio / video file still used by an exercise (for clean-up). */
  function usedFileIds() {
    const ids = [];
    data.trainings.forEach(function (tr) {
      tr.exercises.forEach(function (e) {
        if (e.media.audioFileId) ids.push(e.media.audioFileId);
        if (e.media.videoFileId) ids.push(e.media.videoFileId);
      });
    });
    return ids;
  }

  function replaceAll(newData) {
    data.trainings = newData.trainings;
    data.history = newData.history;
    const lang = data.settings.lang;
    data.settings = newData.settings;
    if (!data.settings.lang) data.settings.lang = lang;
    data.resume = null;
    startBackupCount(true); // the imported file is a fresh backup
    flush();
    notify('replaced');
  }

  function clearAll() {
    window.clearTimeout(saveTimer);
    RWT.storage.clearAll();
    const fresh = RWT.storage.emptyData();
    const lang = data.settings.lang;
    data.trainings = fresh.trainings;
    data.history = fresh.history;
    data.settings = fresh.settings;
    data.settings.lang = lang;
    data.resume = null;
    startBackupCount();
    notify('replaced');
  }

  RWT.workoutManager = {
    init: init,
    data: function () { return data; },
    trainings: trainings,
    getTraining: getTraining,
    createTraining: createTraining,
    duplicateTraining: duplicateTraining,
    removeTraining: removeTraining,
    moveTraining: moveTraining,
    updateTraining: updateTraining,
    chain: chain,
    chainEntries: chainEntries,
    findExercise: findExercise,
    getExercise: getExercise,
    createExercise: createExercise,
    duplicateExercise: duplicateExercise,
    removeExercise: removeExercise,
    moveExercise: moveExercise,
    moveExerciseTo: moveExerciseTo,
    copyExerciseTo: copyExerciseTo,
    allExercises: allExercises,
    updateExercise: updateExercise,
    getPath: getPath,
    validate: validate,
    settings: settings,
    setSetting: setSetting,
    setResume: setResume,
    startBackupCount: startBackupCount,
    snoozeBackup: snoozeBackup,
    usedFileIds: usedFileIds,
    replaceAll: replaceAll,
    clearAll: clearAll,
    flush: flush,
    onChange: function (fn) { listeners.push(fn); },
  };
})((window.RWT = window.RWT || {}));
