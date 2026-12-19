/*
 * planningView.js
 * Layout A – Planning: training tiles, training settings, exercise list,
 * exercise editor (validation, live estimates, media, recording) and history.
 */
(function (RWT) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  const WM = function () { return RWT.workoutManager; };
  const ST = function () { return RWT.statistics; };
  const t = function (k, p) { return RWT.i18n.t(k, p); };

  let trainingId = null;
  let exerciseId = null;
  let metroPreview = false;
  let recorder = null; // { rec, stream, chunks, timer, started }
  const mediaTimers = {};
  const inputErrors = {}; // typed values that cannot be used (e.g. "abc", 700)

  // ---------- helpers ----------
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function training() { return trainingId ? WM().getTraining(trainingId) : null; }
  function exercise() {
    const tr = training();
    return tr && exerciseId ? tr.exercises.find(function (e) { return e.id === exerciseId; }) || null : null;
  }
  function rate() { return WM().settings().voice.rate; }

  function unitShort(u) { return t({ seconds: 'u.s', minutes: 'u.min', hours: 'u.h' }[u]); }

  /** Colour picker: 10 swatches + a custom colour input. */
  function buildSwatches(box, onPick) {
    box.textContent = '';
    RWT.storage.COLORS.forEach(function (c) {
      const b = el('button', 'swatch');
      b.type = 'button';
      b.style.setProperty('--c', c);
      b.setAttribute('role', 'radio');
      b.setAttribute('data-color', c);
      b.setAttribute('aria-label', t('color.pick', { c: c }));
      b.addEventListener('click', function () { onPick(c); });
      box.appendChild(b);
    });
    const custom = el('label', 'swatch swatch-custom');
    custom.title = t('color.custom');
    const inp = el('input');
    inp.type = 'color';
    inp.setAttribute('aria-label', t('color.custom'));
    inp.addEventListener('input', function () { onPick(inp.value); });
    custom.appendChild(inp);
    box.appendChild(custom);
  }

  function markSwatch(box, color) {
    let matched = false;
    box.querySelectorAll('.swatch[data-color]').forEach(function (b) {
      const on = b.getAttribute('data-color') === color;
      matched = matched || on;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    const custom = box.querySelector('.swatch-custom');
    custom.classList.toggle('is-on', !matched);
    custom.style.setProperty('--c', color);
    custom.querySelector('input').value = color;
  }

  // ---------- trainings ----------
  function renderTrainings() {
    const list = $('training-tiles');
    const items = WM().trainings();
    list.textContent = '';
    items.forEach(function (tr) {
      const li = el('li');
      const b = el('button', 'tr-tile' + (tr.id === trainingId ? ' is-selected' : ''));
      b.type = 'button';
      b.style.setProperty('--c', tr.color);
      b.setAttribute('aria-pressed', tr.id === trainingId ? 'true' : 'false');
      b.appendChild(el('span', 'tr-tile-name', tr.name || t('def.untitled')));
      const n = tr.exercises.length;
      const est = ST().estimatePlan(tr.exercises, tr.transitionSec, rate());
      b.appendChild(el('span', 'tr-tile-meta', (n === 1 ? t('tr.exCount1') : t('tr.exCount', { n: n })) + (n ? ' · ' + ST().formatRange(est) : '')));
      const next = tr.nextTrainingId ? WM().getTraining(tr.nextTrainingId) : null;
      if (next) b.appendChild(el('span', 'tr-tile-meta tr-tile-next', '→ ' + (next.name || t('def.untitled'))));
      b.addEventListener('click', function () { selectTraining(tr.id); });
      li.appendChild(b);
      list.appendChild(li);
    });
    const li = el('li');
    const add = el('button', 'tr-tile tr-tile-add', t('plan.newTraining'));
    add.type = 'button';
    add.id = 'btn-new-training';
    add.addEventListener('click', function () {
      const tr = WM().createTraining();
      selectTraining(tr.id);
      $('tr-name').focus();
      $('tr-name').select();
    });
    li.appendChild(add);
    list.appendChild(li);
    $('no-trainings').hidden = items.length > 0;
    $('training-area').hidden = !training();
  }

  function selectTraining(id) {
    trainingId = id;
    const tr = training();
    exerciseId = tr && tr.exercises[0] ? tr.exercises[0].id : null;
    stopMetroPreview();
    renderAll();
  }

  function fillTrainingHead() {
    const tr = training();
    if (!tr) return;
    if (document.activeElement !== $('tr-name')) $('tr-name').value = tr.name;
    if (document.activeElement !== $('tr-transition')) $('tr-transition').value = tr.transitionSec;
    markSwatch($('tr-colors'), tr.color);
    const est = ST().estimatePlan(tr.exercises, tr.transitionSec, rate());
    $('tr-estimate').textContent = tr.exercises.length ? ST().formatRange(est) : '—';
    const i = WM().trainings().indexOf(tr);
    $('tr-left').disabled = i <= 0;
    $('tr-right').disabled = i >= WM().trainings().length - 1;
    // "then continue with" (chain)
    const sel = $('tr-next');
    sel.textContent = '';
    const none = el('option', '', t('tr.nextNone'));
    none.value = '';
    sel.appendChild(none);
    WM().trainings().forEach(function (x) {
      if (x.id === tr.id) return;
      const o = el('option', '', x.name || t('def.untitled'));
      o.value = x.id;
      sel.appendChild(o);
    });
    sel.value = tr.nextTrainingId && WM().getTraining(tr.nextTrainingId) ? tr.nextTrainingId : '';
    const chain = WM().chain(tr.id);
    if (chain.length > 1) {
      const all = WM().chainEntries(tr.id);
      $('tr-chain-info').textContent = chain.map(function (x) { return x.name || t('def.untitled'); }).join(' → ') + ' · ' +
        t('tr.chainEst', { range: ST().formatRange(ST().estimatePlan(all, 0, rate())) });
    } else {
      $('tr-chain-info').textContent = t('tr.chainHint');
    }
    $('tr-start').disabled = WM().chainEntries(tr.id).length === 0;
  }

  // ---------- exercises ----------
  function renderExercises() {
    const tr = training();
    const list = $('exercise-list');
    list.textContent = '';
    if (!tr) return;
    const items = tr.exercises;
    $('list-empty').hidden = items.length > 0;
    $('exercise-count').textContent = items.length ? '(' + items.length + ')' : '';
    items.forEach(function (w, i) {
      const v = WM().validate(w);
      const est = ST().estimate(w, rate());
      const name = w.name || t('def.untitled');
      const li = el('li', 'wcard' + (w.id === exerciseId ? ' is-selected' : '') + (v.canStart ? '' : ' is-draft'));
      li.style.setProperty('--c', w.color);
      const main = el('button', 'wcard-main');
      main.type = 'button';
      main.setAttribute('aria-pressed', w.id === exerciseId ? 'true' : 'false');
      main.appendChild(el('span', 'wcard-index', String(i + 1)));
      const txt = el('span', 'wcard-text');
      txt.appendChild(el('span', 'wcard-name', name));
      const extra = w.workExtra.enabled ? ' + ' + w.workExtra.min + '–' + w.workExtra.max + ' ' + t('u.s') : '';
      txt.appendChild(el('span', 'wcard-meta', w.sets + ' × ' + w.reps + ' · ' + w.workValue + ' ' + unitShort(w.workUnit) + extra + ' · ' + ST().formatRange(est)));
      main.appendChild(txt);
      if (!v.canStart) main.appendChild(el('span', 'badge badge-draft', t('card.draft')));
      main.addEventListener('click', function () { selectExercise(w.id); });
      li.appendChild(main);
      const acts = el('div', 'wcard-actions');
      acts.appendChild(iconBtn('▲', t('ex.moveUp', { name: name }), i === 0, function () { WM().moveExercise(w.id, -1); }));
      acts.appendChild(iconBtn('▼', t('ex.moveDown', { name: name }), i === items.length - 1, function () { WM().moveExercise(w.id, 1); }));
      acts.appendChild(iconBtn('▶', t('ex.startOne', { name: name }), false, function () { startExercise(w.id); }, 'icon-start'));
      li.appendChild(acts);
      list.appendChild(li);
    });
  }

  function iconBtn(sym, label, disabled, fn, extra) {
    const b = el('button', 'icon-btn' + (extra ? ' ' + extra : ''), sym);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.disabled = disabled;
    b.addEventListener('click', fn);
    return b;
  }

  function selectExercise(id) {
    exerciseId = id;
    stopMetroPreview();
    fillForm();
    renderExercises();
    if (window.matchMedia('(max-width: 860px)').matches) $('editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- editor ----------
  function errorKey(path) {
    const m = path.match(/^(intervals\.\w+|workExtra)\.(min|max|enabled)$/);
    return m ? m[1] : path;
  }

  function showErrors(modelFields) {
    const form = $('editor');
    form.querySelectorAll('[data-error-for]').forEach(function (p) { p.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach(function (i) { i.removeAttribute('aria-invalid'); });
    function put(path, msg) {
      const p = form.querySelector('[data-error-for="' + errorKey(path) + '"]');
      if (p && !p.textContent) p.textContent = msg;
      const input = form.querySelector('[data-field="' + path + '"]');
      if (input) input.setAttribute('aria-invalid', 'true');
    }
    Object.keys(inputErrors).forEach(function (path) { put(path, inputErrors[path]); });
    Object.keys(modelFields).forEach(function (path) {
      put(path, modelFields[path]);
      if (/\.min$/.test(path)) put(path.replace(/\.min$/, '.max'), modelFields[path]);
    });
  }

  function readInput(input) {
    const type = input.getAttribute('data-type');
    if (type === 'bool') return { ok: true, value: input.checked };
    if (type === 'text') return { ok: true, value: input.value };
    const raw = input.value.trim();
    const min = Number(input.getAttribute('data-min'));
    const max = Number(input.getAttribute('data-max'));
    const v = Number(raw);
    if (raw === '' || !Number.isFinite(v)) return { ok: false, error: t('v.number', { min: min, max: max }) };
    if (type === 'int' && !Number.isInteger(v)) return { ok: false, error: t('v.whole') };
    if (v < min || v > max) return { ok: false, error: t('v.range', { min: min, max: max }) };
    return { ok: true, value: v };
  }

  /**
   * One "checkbox + min/max seconds" row. path = 'intervals.before' or 'workExtra'.
   * titleKey/noteKey are i18n keys; the row's error line is data-error-for=path.
   */
  function buildRangeRow(box, path, titleKey, noteKey) {
    const id = 'f-' + path.replace(/\./g, '-');
    const row = el('div', 'interval-row');
    row.setAttribute('data-range', path);
    const head = el('label', 'check');
    const cb = el('input');
    cb.type = 'checkbox';
    cb.id = id + '-enabled';
    cb.setAttribute('data-field', path + '.enabled');
    cb.setAttribute('data-type', 'bool');
    head.appendChild(cb);
    const txt = el('span');
    const strong = el('strong');
    strong.setAttribute('data-i18n', titleKey);
    const note = el('span', 'hint-inline');
    note.setAttribute('data-i18n', noteKey);
    txt.appendChild(strong);
    txt.appendChild(note);
    head.appendChild(txt);
    row.appendChild(head);
    const range = el('div', 'interval-range');
    ['min', 'max'].forEach(function (m) {
      const f = el('div', 'field-inline');
      const lab = el('label');
      lab.htmlFor = id + '-' + m;
      lab.setAttribute('data-i18n', 'iv.' + m);
      const inp = el('input');
      inp.id = id + '-' + m;
      inp.type = 'number';
      inp.inputMode = 'numeric';
      inp.min = '0';
      inp.max = String(RWT.storage.LIMITS.interval[1]);
      inp.step = '1';
      inp.setAttribute('data-field', path + '.' + m);
      inp.setAttribute('data-type', 'int');
      inp.setAttribute('data-min', '0');
      inp.setAttribute('data-max', String(RWT.storage.LIMITS.interval[1]));
      f.appendChild(lab);
      f.appendChild(inp);
      const u = el('span', 'unit', t('u.s'));
      u.setAttribute('data-i18n', 'u.s');
      f.appendChild(u);
      range.appendChild(f);
    });
    range.appendChild(el('span', 'interval-count muted'));
    row.appendChild(range);
    const err = el('p', 'field-error');
    err.setAttribute('data-error-for', path);
    row.appendChild(err);
    box.appendChild(row);
  }

  function buildIntervalRows() {
    const box = $('interval-rows');
    RWT.storage.INTERVAL_KEYS.forEach(function (k) { buildRangeRow(box, 'intervals.' + k, 'iv.' + k, 'iv.' + k + 'Note'); });
    buildRangeRow($('work-extra-rows'), 'workExtra', 'g.workExtra', 'f.workExtraNote');
    RWT.i18n.apply(box); // the rows are built after the first translation pass
    RWT.i18n.apply($('work-extra-rows'));
  }

  function fillForm() {
    const w = exercise();
    $('editor').hidden = !w;
    $('editor-empty').hidden = !!w;
    Object.keys(inputErrors).forEach(function (k) { delete inputErrors[k]; });
    if (!w) return;
    document.querySelectorAll('#editor [data-field]').forEach(function (input) {
      const val = WM().getPath(w, input.getAttribute('data-field'));
      if (input.type === 'radio') input.checked = input.value === val;
      else if (input.getAttribute('data-type') === 'bool') input.checked = !!val;
      else input.value = val === undefined || val === null ? '' : val;
    });
    markSwatch($('ex-colors'), w.color);
    renderAudioSource();
    renderMediaPreview('audio');
    renderMediaPreview('video');
    refreshDerived();
  }

  function refreshDerived() {
    const w = exercise();
    if (!w) return;
    const v = WM().validate(w);
    const est = ST().estimate(w, rate());
    $('ed-estimate').textContent = ST().formatRange(est);
    $('ed-estimate-detail').textContent = t('ex.detail', { n: est.n, w: ST().formatDuration(est.w) });
    showErrors(v.fields);
    RWT.storage.INTERVAL_KEYS.forEach(function (k) {
      const it = w.intervals[k];
      const row = document.querySelector('[data-range="intervals.' + k + '"]');
      row.classList.toggle('is-off', !it.enabled);
      const c = ST().intervalCount(k, est.n, w.sets);
      row.querySelector('.interval-count').textContent = it.enabled ? (c === 1 ? t('iv.count1') : t('iv.count', { n: c })) : t('iv.off');
    });
    const xRow = document.querySelector('[data-range="workExtra"]');
    const wr = ST().workRange(w);
    xRow.classList.toggle('is-off', !w.workExtra.enabled);
    xRow.querySelector('.interval-count').textContent = w.workExtra.enabled
      ? t('f.workTotal', { range: (wr[0] === wr[1] ? wr[0] : wr[0] + '–' + wr[1]) + ' ' + t('u.s') })
      : t('iv.off');
    const errs = $('ed-start-errors');
    errs.textContent = '';
    if (!v.canStart) {
      errs.appendChild(el('li', 'start-errors-title', t('ex.draft')));
      v.startErrors.forEach(function (m) { errs.appendChild(el('li', '', m)); });
    }
    $('ed-start').disabled = !v.canStart || Object.keys(inputErrors).length > 0;
    $('f-bpm').disabled = !w.metronome.enabled;
  }

  function onFieldInput(e) {
    const input = e.target;
    const path = input.getAttribute('data-field');
    const w = exercise();
    if (!path || !w) return;
    if (input.type === 'radio' && !input.checked) return;
    const r = readInput(input);
    if (!r.ok) {
      inputErrors[path] = r.error;
      refreshDerived();
      return;
    }
    delete inputErrors[path];
    WM().updateExercise(w.id, path, r.value);
    if (path === 'metronome.bpm' && metroPreview) RWT.audioManager.startMetronome(r.value);
    if (path === 'media.audioUrl') debounceMedia('audio');
    if (path === 'media.videoUrl') debounceMedia('video');
    if (path === 'media.audioSource') renderAudioSource();
  }

  /** On blur: an invalid number goes back to the last saved value. */
  function onFieldChange(e) {
    const input = e.target;
    const path = input.getAttribute('data-field');
    const w = exercise();
    const type = input.getAttribute('data-type');
    if (!path || !w || type === 'bool' || type === 'text') return;
    if (!readInput(input).ok) {
      input.value = WM().getPath(w, path);
      delete inputErrors[path];
      refreshDerived();
      RWT.ui.toast(t('t.invalidReset'));
    }
  }

  // ---------- media ----------
  function debounceMedia(kind) {
    window.clearTimeout(mediaTimers[kind]);
    mediaTimers[kind] = window.setTimeout(function () { renderMediaPreview(kind); }, 600);
  }

  function renderMediaPreview(kind) {
    const w = exercise();
    if (!w) return;
    RWT.audioManager.renderMedia($(kind + '-preview'), kind === 'audio' ? w.media.audioUrl : w.media.videoUrl, kind);
  }

  function renderAudioSource() {
    const w = exercise();
    if (!w) return;
    const src = w.media.audioSource;
    $('src-file').hidden = src !== 'file';
    $('src-url').hidden = src !== 'url';
    $('audio-during-row').hidden = src === 'none';
    const box = $('file-current');
    box.textContent = '';
    if (src !== 'file') return;
    if (!w.media.audioFileId) {
      box.appendChild(el('p', 'hint', t('media.noFile')));
      return;
    }
    const id = w.media.audioFileId;
    const row = el('div', 'file-row');
    row.appendChild(el('span', 'file-name', '🎵 ' + (w.media.audioFileName || 'audio')));
    const rm = el('button', 'btn btn-small btn-danger', t('btn.removeFile'));
    rm.type = 'button';
    rm.addEventListener('click', function () {
      WM().updateExercise(w.id, 'media.audioFileId', '');
      WM().updateExercise(w.id, 'media.audioFileName', '');
      RWT.mediaStore.gc(WM().usedFileIds());
      renderAudioSource();
    });
    row.appendChild(rm);
    box.appendChild(row);
    RWT.mediaStore.url(id).then(function (u) {
      if (exercise() !== w || w.media.audioFileId !== id) return;
      box.appendChild(u ? RWT.audioManager.audioPlayer(u, box) : el('p', 'field-error', t('media.missing')));
    });
  }

  function saveAudioBlob(blob, name) {
    const w = exercise();
    if (!w) return;
    RWT.mediaStore.put(blob, name).then(function (id) {
      WM().updateExercise(w.id, 'media.audioFileId', id);
      WM().updateExercise(w.id, 'media.audioFileName', name);
      WM().updateExercise(w.id, 'media.audioSource', 'file');
      RWT.mediaStore.gc(WM().usedFileIds());
      if (exercise() === w) renderAudioSource();
    }).catch(function (e) {
      RWT.ui.toast(e && e.message === 'too-big' ? t('media.fileTooBig', { mb: RWT.mediaStore.MAX_MB }) : t('t.readFail'));
    });
  }

  function toggleRecording() {
    if (recorder) { recorder.rec.stop(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      RWT.ui.toast(t('media.micDenied'));
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
      const mime = types.find(function (m) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m); });
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorder = { rec: rec, stream: stream, chunks: [], started: Date.now(), timer: null };
      rec.ondataavailable = function (e) { if (e.data && e.data.size) recorder.chunks.push(e.data); };
      rec.onstop = function () {
        const r = recorder;
        recorder = null;
        window.clearInterval(r.timer);
        r.stream.getTracks().forEach(function (tr) { tr.stop(); });
        $('btn-record').textContent = t('btn.record');
        $('btn-record').classList.remove('is-recording');
        $('rec-status').textContent = '';
        const blob = new Blob(r.chunks, { type: rec.mimeType || 'audio/webm' });
        if (blob.size) saveAudioBlob(blob, t('media.recorded', { d: new Date().toLocaleString() }));
      };
      rec.start(250);
      $('btn-record').textContent = t('btn.stopRecord');
      $('btn-record').classList.add('is-recording');
      recorder.timer = window.setInterval(function () {
        const s = Math.round((Date.now() - recorder.started) / 1000);
        $('rec-status').textContent = t('media.recording', { s: ST().formatDuration(s) });
      }, 500);
    }).catch(function () { RWT.ui.toast(t('media.micDenied')); });
  }

  // ---------- metronome preview ----------
  function stopMetroPreview() {
    if (!metroPreview) return;
    metroPreview = false;
    RWT.audioManager.stopMetronome();
    $('btn-metro-test').textContent = t('btn.metroPreview');
    $('btn-metro-test').setAttribute('aria-pressed', 'false');
  }

  // ---------- history ----------
  function renderHistory() {
    const h = WM().data().history;
    const table = $('history-table');
    const body = table.querySelector('tbody');
    body.textContent = '';
    $('history-empty').hidden = h.length > 0;
    table.hidden = h.length === 0;
    h.slice(0, 50).forEach(function (item) {
      const tr = el('tr');
      const d = new Date(item.completedAt);
      tr.appendChild(el('td', '', isNaN(d) ? item.completedAt : d.toLocaleString(RWT.i18n.lang())));
      const name = el('td');
      if (item.color) {
        const dot = el('span', 'dot');
        dot.style.background = item.color;
        name.appendChild(dot);
      }
      name.appendChild(document.createTextNode(item.title));
      tr.appendChild(name);
      tr.appendChild(el('td', '', ST().formatDuration(item.durationSec)));
      tr.appendChild(el('td', '', item.completedReps + ' / ' + item.totalReps));
      const st = el('td');
      st.appendChild(el('span', 'badge ' + (item.status === 'completed' ? 'badge-ok' : 'badge-warn'), t(item.status === 'completed' ? 'status.completed' : 'status.stopped')));
      tr.appendChild(st);
      body.appendChild(tr);
    });
  }

  // ---------- starting ----------
  function startExercise(id) {
    const w = WM().getExercise(id);
    if (!w) return;
    const v = WM().validate(w);
    if (!v.canStart) {
      selectExercise(id);
      RWT.ui.toast(t('t.cantStart', { name: w.name || t('def.untitled'), err: v.startErrors[0] }));
      return;
    }
    const tr = WM().findExercise(id).training;
    RWT.app.startSession([w], { title: w.name, color: tr.color, trainingName: tr.name, transitionSec: 0 });
  }

  function startTraining() {
    const tr = training();
    if (!tr) return;
    const entries = WM().chainEntries(tr.id); // this training + the chained ones
    if (!entries.length) { RWT.ui.toast(t('t.noExercises')); return; }
    const bad = entries.find(function (w) { return !WM().validate(w).canStart; });
    if (bad) {
      const owner = WM().findExercise(bad.id).training;
      if (owner.id !== tr.id) selectTraining(owner.id);
      selectExercise(bad.id);
      RWT.ui.toast(t('t.cantStart', { name: bad.name || t('def.untitled'), err: WM().validate(bad).startErrors[0] }));
      return;
    }
    const title = WM().chain(tr.id).map(function (x) { return x.name || t('def.untitled'); }).join(' → ');
    RWT.app.startSession(entries, { title: title, color: tr.color, trainingName: tr.name, transitionSec: tr.transitionSec });
  }

  function renderAll() {
    renderTrainings();
    fillTrainingHead();
    renderExercises();
    fillForm();
    renderHistory();
  }

  // ---------- init ----------
  function init() {
    buildIntervalRows();
    buildSwatches($('tr-colors'), function (c) { if (trainingId) WM().updateTraining(trainingId, 'color', c); });
    buildSwatches($('ex-colors'), function (c) { if (exerciseId) WM().updateExercise(exerciseId, 'color', c); markSwatch($('ex-colors'), c); });

    const form = $('editor');
    form.addEventListener('input', function (e) { if (e.target.hasAttribute('data-field')) onFieldInput(e); });
    form.addEventListener('change', function (e) {
      if (!e.target.hasAttribute('data-field')) return;
      const type = e.target.getAttribute('data-type');
      if (type === 'bool' || e.target.tagName === 'SELECT' || e.target.type === 'radio') onFieldInput(e);
      else onFieldChange(e);
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });

    // training head
    $('tr-name').addEventListener('input', function () { if (trainingId) WM().updateTraining(trainingId, 'name', this.value); });
    $('tr-transition').addEventListener('input', function () {
      const v = Number(this.value);
      const ok = this.value.trim() !== '' && Number.isInteger(v) && v >= 0 && v <= 600;
      $('tr-transition-error').textContent = ok ? '' : t('v.range', { min: 0, max: 600 });
      if (ok && trainingId) WM().updateTraining(trainingId, 'transitionSec', v);
    });
    $('tr-transition').addEventListener('change', function () {
      const tr = training();
      if (tr) this.value = tr.transitionSec;
      $('tr-transition-error').textContent = '';
    });
    $('tr-start').addEventListener('click', startTraining);
    $('tr-next').addEventListener('change', function () { if (trainingId) WM().updateTraining(trainingId, 'nextTrainingId', this.value); });
    $('btn-save-plan').addEventListener('click', function () {
      WM().flush();
      stopMetroPreview();
      exerciseId = null; // close the editor
      fillForm();
      renderExercises();
      RWT.ui.toast(t('t.planSaved'));
      $('training-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('tr-left').addEventListener('click', function () { WM().moveTraining(trainingId, -1); });
    $('tr-right').addEventListener('click', function () { WM().moveTraining(trainingId, 1); });
    $('tr-duplicate').addEventListener('click', function () {
      const c = WM().duplicateTraining(trainingId);
      if (c) { selectTraining(c.id); RWT.ui.toast(t('t.duplicated')); }
    });
    $('tr-delete').addEventListener('click', function () {
      const tr = training();
      if (!tr) return;
      RWT.ui.confirm(t('dlg.deleteTr'), t('dlg.deleteTrText', { name: tr.name || t('def.untitled'), n: tr.exercises.length }), t('dlg.delete')).then(function (ok) {
        if (!ok) return;
        const list = WM().trainings();
        const i = list.indexOf(tr);
        WM().removeTraining(tr.id);
        RWT.mediaStore.gc(WM().usedFileIds());
        const next = list[i] || list[i - 1];
        selectTraining(next ? next.id : null);
        RWT.ui.toast(t('t.deleted'));
      });
    });

    // exercises
    $('btn-new-exercise').addEventListener('click', function () {
      const ex = WM().createExercise(trainingId);
      if (!ex) return;
      selectExercise(ex.id);
      $('f-name').focus();
      $('f-name').select();
    });
    $('ed-start').addEventListener('click', function () { if (exerciseId) startExercise(exerciseId); });
    $('ed-duplicate').addEventListener('click', function () {
      const c = WM().duplicateExercise(exerciseId);
      if (c) { selectExercise(c.id); RWT.ui.toast(t('t.duplicated')); }
    });
    $('ed-delete').addEventListener('click', function () {
      const w = exercise();
      if (!w) return;
      RWT.ui.confirm(t('dlg.deleteEx'), t('dlg.deleteExText', { name: w.name || t('def.untitled') }), t('dlg.delete')).then(function (ok) {
        if (!ok) return;
        const items = training().exercises;
        const i = items.indexOf(w);
        WM().removeExercise(w.id);
        RWT.mediaStore.gc(WM().usedFileIds());
        const next = items[i] || items[i - 1];
        exerciseId = next ? next.id : null;
        fillForm();
        renderExercises();
        RWT.ui.toast(t('t.deleted'));
      });
    });

    $('btn-voice-test').addEventListener('click', function () {
      const w = exercise();
      if (!w) return;
      if (!RWT.voiceManager.isSupported()) { RWT.ui.toast(t('t.speechNo')); return; }
      RWT.app.speak(w.name || t('def.untitled'));
    });
    $('btn-metro-test').addEventListener('click', function () {
      const w = exercise();
      if (!w) return;
      if (metroPreview) { stopMetroPreview(); return; }
      if (!RWT.audioManager.isSupported()) { RWT.ui.toast(t('t.audioNo')); return; }
      RWT.audioManager.unlock();
      RWT.audioManager.startMetronome(w.metronome.bpm);
      metroPreview = true;
      this.textContent = t('btn.metroStop');
      this.setAttribute('aria-pressed', 'true');
    });

    $('f-audio-file').addEventListener('change', function () {
      const f = this.files && this.files[0];
      if (f) saveAudioBlob(f, f.name);
      this.value = '';
    });
    $('btn-record').addEventListener('click', toggleRecording);

    $('voice-unsupported').hidden = RWT.voiceManager.isSupported();

    WM().onChange(function (reason) {
      if (reason === 'saved') { $('save-status').textContent = t('t.saved'); return; }
      if (reason === 'save-failed') { $('save-status').textContent = t('t.notSaved'); return; }
      if (reason === 'updated') {
        renderExercises();
        renderTrainings();
        fillTrainingHead();
        refreshDerived();
        return;
      }
      if (reason === 'training-updated' || reason === 'settings') {
        renderTrainings();
        fillTrainingHead();
        renderExercises();
        refreshDerived();
        return;
      }
      if (reason === 'replaced') {
        const first = WM().trainings()[0];
        selectTraining(first ? first.id : null);
        return;
      }
      renderTrainings();
      fillTrainingHead();
      renderExercises();
      renderHistory();
    });

    RWT.navigation.onChange(function (view) {
      if (view !== 'plan') {
        stopMetroPreview();
        if (recorder) recorder.rec.stop();
      }
    });
    RWT.i18n.onChange(function () {
      $('save-status').textContent = '';
      buildSwatches($('tr-colors'), function (c) { if (trainingId) WM().updateTraining(trainingId, 'color', c); });
      buildSwatches($('ex-colors'), function (c) { if (exerciseId) WM().updateExercise(exerciseId, 'color', c); markSwatch($('ex-colors'), c); });
      if (!metroPreview) $('btn-metro-test').textContent = t('btn.metroPreview');
      renderAll();
    });

    const first = WM().trainings()[0];
    selectTraining(first ? first.id : null);
  }

  RWT.planningView = { init: init, renderHistory: renderHistory, renderAll: renderAll };
})((window.RWT = window.RWT || {}));
