/*
 * settingsView.js
 * The Settings dialog: theme, sound switch, voice, metronome, new-exercise
 * defaults, signal sounds, app install and data tools.
 * Every change is saved immediately through workoutManager.setSetting().
 */
(function (RWT) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  const WM = function () { return RWT.workoutManager; };
  const t = function (k, p) { return RWT.i18n.t(k, p); };
  let installEvent = null;
  let metroPreview = false;

  function opt(value, label) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    return o;
  }

  function fillVoices() {
    const sel = $('s-voice');
    const s = WM().settings();
    const langCode = RWT.i18n.speechLang();
    const langName = RWT.i18n.LANG_INFO[RWT.i18n.lang()].label;
    const list = RWT.voiceManager.voicesFor(langCode);
    sel.textContent = '';
    sel.appendChild(opt('', t('s.voiceAuto', { lang: langName })));
    list.forEach(function (v) { sel.appendChild(opt(v.voiceURI, v.name + ' (' + v.lang + ')')); });
    sel.value = list.some(function (v) { return v.voiceURI === s.voice.uri; }) ? s.voice.uri : '';
    const note = $('s-voice-note');
    note.hidden = !RWT.voiceManager.isMissing(langCode);
    note.textContent = t('voice.missing', { lang: RWT.i18n.langName() }) + ' ' + t('voice.howto');
    sel.disabled = !RWT.voiceManager.isSupported();
  }

  function fillSounds() {
    const s = WM().settings().sounds;
    document.querySelectorAll('[data-sound]').forEach(function (sel) {
      sel.textContent = '';
      sel.appendChild(opt('none', t('sound.none')));
      RWT.audioManager.SOUND_IDS.forEach(function (id) { sel.appendChild(opt(id, t('sound.' + id))); });
      sel.value = s[sel.getAttribute('data-sound')] || 'none';
    });
  }

  /** Checkboxes with data-setting="path", numbers with data-setting-num="path". */
  function fillGlobals() {
    const s = WM().settings();
    document.querySelectorAll('[data-setting]').forEach(function (cb) { cb.checked = !!WM().getPath(s, cb.getAttribute('data-setting')); });
    document.querySelectorAll('[data-setting-num]').forEach(function (inp) { inp.value = WM().getPath(s, inp.getAttribute('data-setting-num')); });
    showDependent();
  }

  /** Without sound its settings are locked; the metronome details show only when it is on. */
  function showDependent() {
    const s = WM().settings();
    document.querySelectorAll('[data-needs-sound]').forEach(function (fs) { fs.disabled = !s.sound; });
    $('s-metro-more').hidden = !s.metronome.enabled;
    if (!s.sound || !s.metronome.enabled) stopMetroPreview();
  }

  function startMetroPreview() {
    const m = WM().settings().metronome;
    RWT.audioManager.resetMetronome();
    RWT.audioManager.startMetronome(m.bpm, m.accent);
    metroPreview = true;
    renderMetroTest();
  }

  function stopMetroPreview() {
    if (!metroPreview) return;
    metroPreview = false;
    RWT.audioManager.stopMetronome();
    renderMetroTest();
    RWT.workoutView.syncMetronome(); // a running training gets its own beat back
  }

  function renderMetroTest() {
    $('s-metro-test').textContent = t(metroPreview ? 'btn.metroStop' : 'btn.metroPreview');
    $('s-metro-test').setAttribute('aria-pressed', metroPreview ? 'true' : 'false');
  }

  /** A number the metronome can use, or null. */
  function readNumber(inp) {
    const v = Number(inp.value);
    return inp.value.trim() !== '' && Number.isInteger(v) && v >= Number(inp.min) && v <= Number(inp.max) ? v : null;
  }

  function fill() {
    const s = WM().settings();
    fillGlobals();
    renderMetroTest();
    document.querySelectorAll('input[name="s-theme"]').forEach(function (r) { r.checked = r.value === s.theme; });
    $('s-rate').value = s.voice.rate;
    $('s-rate-out').textContent = Number(s.voice.rate).toFixed(1);
    $('s-volume').value = s.sounds.volume;
    $('s-countdown').checked = s.countdownBeeps;
    $('s-vibrate').checked = s.vibrate;
    document.querySelectorAll('[data-tpl]').forEach(function (cb) { cb.checked = !!s.template[cb.getAttribute('data-tpl')]; });
    fillVoices();
    fillSounds();
  }

  function open() {
    fill();
    const dlg = $('settings-dialog');
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }

  // ---------- data tools ----------
  function exportData() {
    const text = RWT.storage.exportJSON(WM().data());
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'random-workout-timer-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    WM().startBackupCount(true);
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = function () {
      let clean;
      try {
        clean = RWT.storage.parseImport(String(reader.result));
      } catch (e) {
        RWT.ui.alert(t('dlg.importFail'), e.message);
        return;
      }
      RWT.ui.confirm(t('dlg.import'), t('dlg.importText', { t: clean.trainings.length, h: clean.history.length }), t('dlg.importOk')).then(function (ok) {
        if (!ok) return;
        WM().replaceAll(clean);
        RWT.app.applySettings();
        fill();
        RWT.ui.toast(t('t.imported'));
      });
    };
    reader.onerror = function () { RWT.ui.alert(t('dlg.importFail'), t('t.readFail')); };
    reader.readAsText(file);
  }

  function init() {
    $('btn-settings').addEventListener('click', open);
    $('settings-dialog').addEventListener('close', stopMetroPreview);

    document.querySelectorAll('[data-setting]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        WM().setSetting(cb.getAttribute('data-setting'), cb.checked);
        showDependent();
      });
    });
    document.querySelectorAll('[data-setting-num]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const v = readNumber(inp);
        if (v === null) inp.setAttribute('aria-invalid', 'true');
        else inp.removeAttribute('aria-invalid');
        if (v === null) return;
        WM().setSetting(inp.getAttribute('data-setting-num'), v);
        if (metroPreview) startMetroPreview();
      });
      inp.addEventListener('change', function () { // an unusable number goes back to the saved one
        if (readNumber(inp) !== null) return;
        inp.value = WM().getPath(WM().settings(), inp.getAttribute('data-setting-num'));
        inp.removeAttribute('aria-invalid');
        RWT.ui.toast(t('v.range', { min: inp.min, max: inp.max }));
      });
    });
    $('s-metro-test').addEventListener('click', function () {
      if (metroPreview) { stopMetroPreview(); return; }
      if (!RWT.audioManager.isSupported()) { RWT.ui.toast(t('t.audioNo')); return; }
      RWT.audioManager.unlock();
      startMetroPreview();
    });
    $('voice-unsupported').hidden = RWT.voiceManager.isSupported();

    document.querySelectorAll('input[name="s-theme"]').forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) RWT.app.setTheme(r.value); });
    });
    $('s-voice').addEventListener('change', function () { WM().setSetting('voice.uri', this.value); });
    $('s-rate').addEventListener('input', function () {
      const v = Number(this.value);
      $('s-rate-out').textContent = v.toFixed(1);
      WM().setSetting('voice.rate', v);
    });
    $('s-voice-test').addEventListener('click', function () {
      if (!RWT.voiceManager.isSupported()) { RWT.ui.toast(t('t.speechNo')); return; }
      RWT.app.speak(t('say.next', { name: t('f.namePh') }));
    });
    document.querySelectorAll('[data-sound]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        WM().setSetting('sounds.' + sel.getAttribute('data-sound'), sel.value);
        RWT.audioManager.unlock();
        RWT.audioManager.play(sel.value);
      });
    });
    document.querySelectorAll('[data-preview]').forEach(function (b) {
      b.addEventListener('click', function () {
        RWT.audioManager.unlock();
        RWT.audioManager.play($(b.getAttribute('data-preview')).value);
      });
    });
    $('s-volume').addEventListener('input', function () {
      const v = Number(this.value);
      WM().setSetting('sounds.volume', v);
      RWT.audioManager.setVolume(v);
    });
    $('s-volume').addEventListener('change', function () { RWT.audioManager.play('beep'); });
    $('s-countdown').addEventListener('change', function () { WM().setSetting('countdownBeeps', this.checked); });
    $('s-vibrate').addEventListener('change', function () { WM().setSetting('vibrate', this.checked); });
    document.querySelectorAll('[data-tpl]').forEach(function (cb) {
      cb.addEventListener('change', function () { WM().setSetting('template.' + cb.getAttribute('data-tpl'), cb.checked); });
    });

    $('btn-export').addEventListener('click', exportData);
    $('file-import').addEventListener('change', function () {
      if (this.files && this.files[0]) importData(this.files[0]);
      this.value = '';
    });
    $('btn-clear').addEventListener('click', function () {
      RWT.ui.confirm(t('dlg.clear'), t('dlg.clearText'), t('dlg.clearOk')).then(function (ok) {
        if (!ok) return;
        RWT.workoutView.stop();
        WM().clearAll();
        RWT.mediaStore.clear();
        RWT.app.applySettings();
        fill();
        RWT.ui.toast(t('t.cleared'));
      });
    });

    // "Install app" button (Android / desktop Chrome & Edge; iPhone uses Share → Add to Home Screen)
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      installEvent = e;
      $('btn-install').hidden = false;
    });
    $('btn-install').addEventListener('click', function () {
      if (!installEvent) return;
      installEvent.prompt();
      installEvent.userChoice.finally(function () { installEvent = null; $('btn-install').hidden = true; });
    });

    RWT.voiceManager.onVoicesChanged(fillVoices);
    RWT.i18n.onChange(fill);
  }

  RWT.settingsView = {
    init: init,
    open: open,
    exportData: exportData,
    offlineReady: function () { $('offline-ready').hidden = false; },
  };
})((window.RWT = window.RWT || {}));
