/*
 * app.js
 * Starts the application and wires the modules together. Also holds small
 * shared helpers: toasts, confirm dialogs, theme, language picker, speech
 * in the app language, and the offline service worker registration.
 */
(function (RWT) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  const t = function (k, p) { return RWT.i18n.t(k, p); };

  // Small flag images (flag emoji do not show on Windows).
  const FLAGS = {
    en: '<svg viewBox="0 0 60 30" aria-hidden="true"><clipPath id="fc"><path d="M0 0v30h60V0z"/></clipPath><clipPath id="ft"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath><g clip-path="url(#fc)"><path d="M0 0v30h60V0z" fill="#012169"/><path d="M0 0l60 30m0-30L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30m0-30L0 30" clip-path="url(#ft)" stroke="#C8102E" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/></g></svg>',
    hu: '<svg viewBox="0 0 6 3" aria-hidden="true"><path fill="#477050" d="M0 0h6v3H0z"/><path fill="#fff" d="M0 0h6v2H0z"/><path fill="#CE2939" d="M0 0h6v1H0z"/></svg>',
    de: '<svg viewBox="0 0 5 3" aria-hidden="true"><path d="M0 0h5v3H0z"/><path fill="#D00" d="M0 1h5v2H0z"/><path fill="#FFCE00" d="M0 2h5v1H0z"/></svg>',
  };

  // ---------- toast & dialogs ----------
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove('is-visible'); }, 3500);
  }

  /** Promise<boolean>. Uses <dialog> when available, window.confirm otherwise. */
  function confirmDialog(title, message, okLabel, alertOnly) {
    const dlg = $('confirm-dialog');
    if (!dlg || typeof dlg.showModal !== 'function') {
      if (alertOnly) { window.alert(title + '\n\n' + message); return Promise.resolve(true); }
      return Promise.resolve(window.confirm(title + '\n\n' + message));
    }
    $('confirm-title').textContent = title;
    $('confirm-text').textContent = message;
    const ok = $('confirm-ok');
    ok.textContent = okLabel || t('dlg.ok');
    ok.className = 'btn ' + (alertOnly ? 'btn-primary' : 'btn-danger');
    $('confirm-cancel').hidden = !!alertOnly;
    dlg.returnValue = 'cancel';
    return new Promise(function (resolve) {
      dlg.addEventListener('close', function onClose() {
        dlg.removeEventListener('close', onClose);
        resolve(dlg.returnValue === 'ok');
      });
      dlg.showModal();
      (alertOnly ? ok : $('confirm-cancel')).focus();
    });
  }

  RWT.ui = {
    toast: toast,
    confirm: function (title, message, okLabel) { return confirmDialog(title, message, okLabel, false); },
    alert: function (title, message) { return confirmDialog(title, message, t('dlg.ok'), true); },
  };

  // ---------- theme ----------
  function systemDark() { return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; }

  function applyTheme() {
    const pref = RWT.workoutManager.settings().theme;
    const dark = pref === 'dark' || (pref === 'system' && systemDark());
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b1020' : '#111827');
  }

  function setTheme(value) {
    RWT.workoutManager.setSetting('theme', value);
    applyTheme();
  }

  // ---------- language picker ----------
  function renderLangButton() {
    const code = RWT.i18n.lang();
    $('lang-flag').innerHTML = FLAGS[code]; // static, trusted markup
    $('lang-code').textContent = code.toUpperCase();
    document.querySelectorAll('#lang-menu [role="option"]').forEach(function (li) {
      li.setAttribute('aria-selected', li.getAttribute('data-lang') === code ? 'true' : 'false');
    });
  }

  function setLang(code) {
    RWT.workoutManager.setSetting('lang', code);
    RWT.i18n.setLang(code);
    renderLangButton();
  }

  function initLangPicker() {
    const btn = $('lang-btn');
    const menu = $('lang-menu');
    RWT.storage.LANGS.forEach(function (code) {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('data-lang', code);
      li.tabIndex = -1;
      const flag = document.createElement('span');
      flag.className = 'flag';
      flag.innerHTML = FLAGS[code]; // static, trusted markup
      li.appendChild(flag);
      li.appendChild(document.createTextNode(RWT.i18n.LANG_INFO[code].label));
      li.addEventListener('click', function () { setLang(code); close(); btn.focus(); });
      li.addEventListener('keydown', function (e) {
        const items = Array.prototype.slice.call(menu.children);
        const i = items.indexOf(li);
        if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); (items[i - 1] || items[items.length - 1]).focus(); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.click(); }
        else if (e.key === 'Escape') { close(); btn.focus(); }
      });
      menu.appendChild(li);
    });
    function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    function openMenu() {
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      const sel = menu.querySelector('[aria-selected="true"]') || menu.firstChild;
      sel.focus();
    }
    btn.addEventListener('click', function () { if (menu.hidden) openMenu(); else close(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.lang-picker')) close(); });
    renderLangButton();
  }

  // ---------- speech in the app language ----------
  function speak(text) {
    const s = RWT.workoutManager.settings().voice;
    RWT.voiceManager.speak(text, { lang: RWT.i18n.speechLang(), uri: s.uri, rate: s.rate });
  }

  /** What the voice reads during a training: settings.voice, or null when the app stays silent. */
  function trainingVoice() {
    const s = RWT.workoutManager.settings();
    const canSpeak = RWT.voiceManager.isSupported() && !RWT.voiceManager.isMissing(RWT.i18n.speechLang());
    return s.sound && canSpeak ? s.voice : null;
  }

  // ---------- sessions ----------
  /** entries = exercises to run; opts: see workoutView.load() */
  function startSession(entries, opts) {
    const go = function () {
      RWT.workoutView.load(entries, opts);
      RWT.navigation.go('workout');
    };
    if (RWT.workoutView.isActive()) {
      RWT.ui.confirm(t('dlg.running'), t('dlg.runningText', { name: opts.title }), t('dlg.runningOk')).then(function (ok) {
        if (ok) { RWT.workoutView.stop(); go(); }
        else RWT.navigation.go('workout');
      });
      return;
    }
    go();
  }

  function applySettings() {
    const s = RWT.workoutManager.settings();
    if (!s.lang) s.lang = RWT.i18n.detect();
    RWT.i18n.setLang(s.lang);
    renderLangButton();
    applyTheme();
    RWT.audioManager.setVolume(s.sounds.volume);
  }

  RWT.app = { startSession: startSession, speak: speak, trainingVoice: trainingVoice, setTheme: setTheme, applySettings: applySettings };

  // ---------- offline support (service worker) ----------
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      if (reg.active) RWT.settingsView.offlineReady();
      navigator.serviceWorker.ready.then(function () { RWT.settingsView.offlineReady(); });
    }).catch(function () { /* not allowed here (e.g. inside a sandboxed preview) */ });
  }

  // ---------- boot ----------
  function boot() {
    const loaded = RWT.storage.load();
    RWT.workoutManager.init(loaded.data);
    const s = loaded.data.settings;
    if (!s.lang) s.lang = RWT.i18n.detect();
    RWT.i18n.setLang(s.lang);
    applyTheme();
    RWT.audioManager.setVolume(s.sounds.volume);
    RWT.audioManager.installAutoUnlock();
    initLangPicker();
    // No voice for the app language: say so once instead of reading with a foreign voice.
    let voiceWarned = false;
    RWT.voiceManager.onMissing(function () {
      if (voiceWarned) return;
      voiceWarned = true;
      toast(t('t.voiceMissing', { lang: RWT.i18n.langName() }));
    });

    $('btn-theme').addEventListener('click', function () {
      setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = function () { if (RWT.workoutManager.settings().theme === 'system') applyTheme(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }

    RWT.planningView.init();
    RWT.workoutView.init();
    RWT.settingsView.init();
    RWT.navigation.init();
    RWT.mediaStore.gc(RWT.workoutManager.usedFileIds());
    registerServiceWorker();

    if (loaded.error) RWT.ui.alert(t('dlg.loadFail'), t('dlg.loadFailText', { err: loaded.error }));
    else if (!RWT.storage.isPersistent()) toast(t('t.storageBlocked'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})((window.RWT = window.RWT || {}));
