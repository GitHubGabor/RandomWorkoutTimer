/*
 * workoutView.js
 * Layout B – Workout mode: big timer, phase colours, controls, voice, sounds,
 * metronome, workout music, the exercise video (muted by default, so the user's
 * own music can play underneath) and the completion summary. Drives one TimerEngine.
 */
(function (RWT) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  const fmt = function (s) { return RWT.statistics.formatDuration(s); };
  const t = function (k, p) { return RWT.i18n.t(k, p); };
  const settings = function () { return RWT.workoutManager.settings(); };

  let engine = null;
  let session = null; // { entries, title, color, trainingName }
  let currentEntryIndex = -1;
  let audio = { key: '', el: null };
  let wakeLock = null;
  let lastBeep = null;
  let lastSnapshot = null;
  let video = { key: '', kind: '', el: null, muted: true }; // muted stays as chosen for the session

  function text(id, value) { $(id).textContent = value; }

  // ---------- rendering ----------
  function showEntry(index) {
    const w = session.entries[index];
    currentEntryIndex = index;
    const multi = session.entries.length > 1;
    $('wo-training-dot').style.background = w._trainingColor || session.color;
    text('wo-training', w._trainingName || session.trainingName || session.title);
    text('wo-entry', multi ? '· ' + t('wo.exOf', { i: index + 1, n: session.entries.length }) : '');
    $('wo-ex-dot').style.background = w.color;
    text('wo-exercise', w.name);
    const desc = $('wo-desc');
    desc.textContent = '';
    if (w.description.trim()) {
      const p = document.createElement('p');
      p.className = 'desc-text';
      p.textContent = w.description;
      desc.appendChild(p);
    }
    $('wo-desc-wrap').hidden = !w.description.trim();
    setupAudio(w);
    setupVideo(w);
  }

  function setPhaseCard(state, label, sub) {
    $('phase-card').setAttribute('data-phase', state);
    document.body.setAttribute('data-phase', state);
    text('phase-label', label);
    text('phase-sub', sub);
  }

  function renderPhase(p, holding) {
    if (!p) return;
    const w = session.entries[p.entryIndex];
    let sub = '';
    if (p.type === 'work') sub = w.name;
    else if (p.type === 'prepare') sub = holding || (p.waitForVoice && RWT.voiceManager.isBusy()) ? t('sub.reading') : t('sub.prepare', { name: w.name });
    else if (p.type === 'setRest') sub = t('sub.setRest', { n: p.set + 1 });
    else sub = t('sub.' + p.type);
    setPhaseCard(p.type, t('phase.' + p.type), sub);
    renderNextButton(p);
  }

  /** "Next: Rest" / "Next: Snow angel" – what one press of the button jumps to. */
  function nextLabel(cur, nx) {
    if (!nx) return t('next.end');
    const w = session.entries[nx.entryIndex];
    if (nx.type === 'rest') return t('next.rest');
    if (nx.type === 'setRest') return t('next.setRest');
    if (nx.type === 'prepare' || !cur || nx.entryIndex !== cur.entryIndex) return w.name || t('def.untitled');
    return t('next.work') + ' ' + nx.set + '/' + nx.rep;
  }

  function renderNextButton(p) {
    const b = $('c-skip');
    const label = nextLabel(p, engine ? engine.upcoming() : null);
    b.textContent = t('c.nextTo', { what: label });
    b.title = b.textContent;
    b.disabled = !p;
  }

  function renderTick(s) {
    lastSnapshot = s;
    const p = s.phase;
    const sec = Math.ceil(s.phaseRemainingMs / 1000);
    text('countdown', fmt(sec));
    const frac = s.phaseDurationMs ? 1 - s.phaseRemainingMs / s.phaseDurationMs : 1;
    $('phase-bar-fill').style.transform = 'scaleX(' + Math.min(Math.max(frac, 0), 1) + ')';
    if (p) {
      const w = s.entry;
      if (p.repIndex < 0) {
        text('st-set', '– / ' + w.sets);
        text('st-rep', '– / ' + w.reps);
      } else {
        text('st-set', p.set + ' / ' + w.sets);
        text('st-rep', p.rep + ' / ' + w.reps);
      }
      if (p.type === 'prepare' && s.status === 'running') renderPhase(p, s.holding);
      // 3-2-1 beeps at the end of every waiting phase
      if (settings().countdownBeeps && s.status === 'running' && RWT.TimerEngine.isWaiting(p) && sec >= 1 && sec <= 3 && p.duration > 3 && !s.holding) {
        const key = p.entryIndex + ':' + p.repIndex + ':' + p.type + ':' + sec;
        if (lastBeep !== key) {
          lastBeep = key;
          RWT.audioManager.play('count');
        }
      }
    }
    text('st-elapsed', fmt(s.elapsedMs / 1000));
    const rmin = Math.ceil(s.remainingMin);
    const rmax = Math.ceil(s.remainingMax);
    text('st-remaining', rmin === rmax ? fmt(rmin) : fmt(rmin) + ' – ' + fmt(rmax));
    const pct = s.totalReps ? Math.round((s.completedReps / s.totalReps) * 100) : 0;
    $('progress-fill').style.width = pct + '%';
    $('progress').setAttribute('aria-valuenow', String(pct));
    text('progress-text', t('st.progressText', { d: s.completedReps, t: s.totalReps, p: pct }));
  }

  function renderControls() {
    const st = engine ? engine.status : 'idle';
    const show = function (id, on) { $(id).hidden = !on; };
    show('c-start', st === 'ready');
    show('c-pause', st === 'running');
    show('c-resume', st === 'paused');
    show('c-skip', st === 'running' || st === 'paused');
    show('c-restart', st === 'running' || st === 'paused');
    show('c-stop', st === 'running' || st === 'paused');
    document.body.classList.toggle('is-paused', st === 'paused');
    $('nav-live').hidden = !(st === 'running' || st === 'paused');
    if (st === 'paused') text('phase-sub', t('sub.paused'));
  }

  // ---------- workout music ----------
  function clearAudio() {
    if (audio.el && audio.el.pause) {
      audio.el.pause();
      audio.el.removeAttribute('src');
    }
    audio = { key: '', el: null };
    $('wo-audio').textContent = '';
    $('wo-audio').hidden = true;
  }

  function setupAudio(w) {
    const m = w.media;
    const box = $('wo-audio');
    let key = '';
    if (m.audioDuringWorkout && m.audioSource === 'file' && m.audioFileId) key = 'file:' + m.audioFileId;
    if (m.audioDuringWorkout && m.audioSource === 'url' && m.audioUrl.trim()) key = 'url:' + m.audioUrl.trim();
    if (key === audio.key) return; // same music continues into the next exercise
    clearAudio();
    if (!key) return;
    audio.key = key;
    box.hidden = false;
    const label = document.createElement('p');
    label.className = 'hint';
    label.textContent = t('wo.audio');
    box.appendChild(label);
    const attach = function (src) {
      if (audio.key !== key) return;
      if (!src) {
        const p = document.createElement('p');
        p.className = 'hint';
        p.textContent = t('media.missing');
        box.appendChild(p);
        return;
      }
      const el = RWT.audioManager.audioPlayer(src, box);
      el.loop = true;
      el.preload = 'auto';
      audio.el = el;
      box.appendChild(el);
      if (engine && engine.status === 'running') playAudio();
    };
    if (key.indexOf('file:') === 0) {
      RWT.mediaStore.url(m.audioFileId).then(attach);
    } else {
      const holder = document.createElement('div');
      box.appendChild(holder);
      const kind = RWT.audioManager.renderMedia(holder, m.audioUrl, 'audio');
      if (kind === 'audio') audio.el = holder.querySelector('audio');
      if (audio.el) audio.el.loop = true;
    }
  }

  function playAudio() {
    if (audio.el && audio.el.play) {
      const pr = audio.el.play();
      if (pr && pr.catch) pr.catch(function () { /* blocked: the user can press play */ });
    }
  }
  function pauseAudio() { if (audio.el && audio.el.pause) audio.el.pause(); }

  // ---------- exercise video ----------
  /** Send a command to an embedded YouTube / Vimeo player (needs enablejsapi / api=1). */
  function postToPlayer(cmd) {
    const f = video.el;
    if (!f || !f.contentWindow) return;
    try {
      if (video.kind === 'youtube') {
        f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: cmd, args: [] }), '*');
      } else if (video.kind === 'vimeo') {
        const map = { playVideo: { method: 'play' }, pauseVideo: { method: 'pause' }, mute: { method: 'setVolume', value: 0 }, unMute: { method: 'setVolume', value: 1 } };
        if (map[cmd]) f.contentWindow.postMessage(JSON.stringify(map[cmd]), '*');
      }
    } catch (e) { /* ignore */ }
  }

  /** Make the video match the timer: plays while running, sound as the toggle says. */
  function syncVideo() {
    const running = !!(engine && engine.status === 'running');
    const el = video.el;
    const btn = $('wo-video-sound');
    btn.textContent = video.muted ? t('wo.soundOff') : t('wo.soundOn');
    btn.setAttribute('aria-pressed', video.muted ? 'false' : 'true');
    if (!el) return;
    if (video.kind === 'file') {
      el.muted = video.muted;
      if (running) {
        const pr = el.play();
        if (pr && pr.catch) pr.catch(function () { /* blocked: the user can press play */ });
      } else el.pause();
    } else {
      postToPlayer(video.muted ? 'mute' : 'unMute');
      postToPlayer(running ? 'playVideo' : 'pauseVideo');
    }
  }

  function clearVideo() {
    if (video.el && video.kind === 'file') { video.el.pause(); video.el.removeAttribute('src'); }
    video.key = '';
    video.kind = '';
    video.el = null;
    $('wo-video').textContent = '';
    $('wo-video-wrap').hidden = true;
  }

  function setupVideo(w) {
    const m = w.media;
    let key = '';
    if (m.videoSource === 'file' && m.videoFileId) key = 'file:' + m.videoFileId;
    if (m.videoSource === 'url' && m.videoUrl.trim()) key = 'url:' + m.videoUrl.trim();
    if (key === video.key) return; // same video continues into the next exercise
    clearVideo();
    if (!key) return;
    video.key = key;
    const box = $('wo-video');
    $('wo-video-wrap').hidden = false;
    const addVideoEl = function (src) {
      const v = document.createElement('video');
      v.src = src;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.preload = 'auto';
      v.controls = true;
      v.className = 'wo-video-el';
      video.kind = 'file';
      video.el = v;
      box.appendChild(v);
      syncVideo();
    };
    if (key.indexOf('file:') === 0) {
      RWT.mediaStore.url(m.videoFileId).then(function (u) {
        if (video.key !== key) return;
        if (u) addVideoEl(u);
        else {
          const p = document.createElement('p');
          p.className = 'hint';
          p.textContent = t('media.videoMissing');
          box.appendChild(p);
        }
      });
      return;
    }
    const info = RWT.audioManager.classifyUrl(m.videoUrl, 'video');
    if (info.kind === 'video') { addVideoEl(info.url); return; }
    if (info.kind === 'youtube' || info.kind === 'vimeo') {
      const id = info.embed.split('/').pop();
      const params = info.kind === 'youtube'
        ? '?enablejsapi=1&mute=1&loop=1&playlist=' + id + '&playsinline=1&rel=0&modestbranding=1' + (/^https?:$/.test(location.protocol) ? '&origin=' + encodeURIComponent(location.origin) : '')
        : '?api=1&muted=1&loop=1&playsinline=1';
      const f = document.createElement('iframe');
      f.src = info.embed + params;
      f.title = 'Video';
      f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.className = 'media-frame';
      // the player inside needs a moment after "load" before it accepts commands
      f.addEventListener('load', function () {
        [400, 1200, 2500].forEach(function (ms) { window.setTimeout(function () { if (video.el === f) syncVideo(); }, ms); });
      });
      video.kind = info.kind;
      video.el = f;
      box.appendChild(f);
      syncVideo();
      return;
    }
    // a link that cannot be embedded: show it as a plain link
    RWT.audioManager.renderMedia(box, m.videoUrl, 'video');
    $('wo-video-sound').hidden = true;
  }

  // ---------- device helpers ----------
  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', function () { wakeLock = null; });
      }
    } catch (e) { wakeLock = null; }
  }
  function releaseWakeLock() {
    if (wakeLock) { wakeLock.release().catch(function () {}); wakeLock = null; }
  }
  function vibrate(pattern) {
    if (settings().vibrate && navigator.vibrate) { try { navigator.vibrate(pattern); } catch (e) { /* ignore */ } }
  }

  /**
   * What the voice says when a phase starts.
   *  - PREPARE (the pause before the exercise): the name (+ the description, if ticked)
   *  - first repetition of a set: the name, if "at the start of every set" is ticked
   *    (or for set 1 with "once", when the exercise has no PREPARE pause)
   */
  function announce(p, w) {
    const v = w.voice;
    const nameOn = v.nameFirstSet || v.nameEverySet;
    if (p.type === 'prepare') {
      if (p.waitForVoice) RWT.app.speak((nameOn ? w.name + '. ' : '') + w.description.trim());
      else if (nameOn) RWT.app.speak(w.name);
    } else if (p.type === 'work' && p.rep === 1) {
      if (p.set === 1) {
        if (nameOn && !RWT.intervalManager.needsPrepare(w)) RWT.app.speak(w.name);
      } else if (v.nameEverySet) {
        RWT.app.speak(w.name);
      }
    }
  }

  // ---------- engine hooks ----------
  const hooks = {
    onPhase: function (e) {
      const p = e.phase;
      if (p.entryIndex !== currentEntryIndex) showEntry(p.entryIndex);
      renderPhase(p, false);
      const w = session.entries[p.entryIndex];
      if (p.type === 'work' && w.metronome.enabled && engine.status === 'running') RWT.audioManager.startMetronome(w.metronome.bpm);
      else RWT.audioManager.stopMetronome();
      if (e.stale) return; // phase already over (tab was in the background): stay quiet
      const so = settings().sounds;
      RWT.audioManager.play(p.type === 'work' ? so.work : so.rest);
      vibrate(p.type === 'work' ? [250] : [80, 60, 80]);
      announce(p, w);
    },
    holdPhase: function () { return RWT.voiceManager.isBusy(); },
    onTick: renderTick,
    onState: function (st) {
      renderControls();
      if (st === 'running') {
        requestWakeLock();
        const p = engine.phase;
        if (p) {
          renderPhase(p, engine.holding);
          const w = session.entries[p.entryIndex];
          if (p.type === 'work' && w.metronome.enabled && !RWT.audioManager.isMetronomeRunning()) RWT.audioManager.startMetronome(w.metronome.bpm);
          if (p.type === 'prepare' && p.waitForVoice) announce(p, w); // resumed: read the instructions again
        }
        playAudio();
      } else {
        RWT.audioManager.stopMetronome();
        if (st === 'paused') { RWT.voiceManager.cancel(); pauseAudio(); }
      }
      syncVideo();
    },
    onFinish: function (summary) {
      RWT.audioManager.cleanup();
      pauseAudio();
      releaseWakeLock();
      if (summary.status === 'completed') {
        RWT.audioManager.play(settings().sounds.finish);
        vibrate([300, 100, 300]);
        RWT.app.speak(t('say.complete'));
      } else {
        RWT.voiceManager.cancel();
      }
      saveHistory(summary);
      showSummary(summary);
    },
  };

  function saveHistory(summary) {
    RWT.statistics.addHistory(RWT.workoutManager.data(), {
      title: summary.title,
      color: session.color,
      durationSec: summary.elapsedSec,
      status: summary.status,
      completedReps: summary.completedReps,
      totalReps: summary.totalReps,
    });
    RWT.workoutManager.flush();
    RWT.planningView.renderHistory();
  }

  let lastSummary = null;
  function showSummary(s) {
    lastSummary = s;
    $('wo-session').hidden = true;
    $('wo-summary').hidden = false;
    document.body.setAttribute('data-phase', s.status);
    const done = s.status === 'completed';
    const st = $('sum-status');
    st.textContent = t(done ? 'sum.completed' : 'sum.stopped');
    st.className = 'sum-status ' + (done ? 'is-done' : 'is-stopped');
    text('sum-title', s.title);
    text('sum-elapsed', fmt(s.elapsedSec));
    text('sum-min', fmt(s.estimate.min));
    text('sum-max', fmt(s.estimate.max));
    text('sum-exercises', s.completedExercises + ' / ' + s.entries.length);
    const body = $('sum-rows');
    body.textContent = '';
    s.entries.forEach(function (e) {
      const tr = document.createElement('tr');
      const name = document.createElement('td');
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = e.color;
      name.appendChild(dot);
      name.appendChild(document.createTextNode(e.name));
      tr.appendChild(name);
      [e.completedSets + ' / ' + e.totalSets, e.completedReps + ' / ' + e.totalReps].forEach(function (v) {
        const td = document.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  function renderReady() {
    const w = session.entries[0];
    const est = RWT.statistics.estimatePlan(session.entries, settings().voice.rate);
    setPhaseCard('ready', t('phase.ready'), t('sub.ready'));
    text('countdown', '00:00');
    $('phase-bar-fill').style.transform = 'scaleX(0)';
    text('st-set', '0 / ' + w.sets);
    text('st-rep', '0 / ' + w.reps);
    text('st-elapsed', '00:00');
    text('st-remaining', RWT.statistics.formatRange(est));
    const total = session.entries.reduce(function (a, x) { return a + RWT.statistics.totalReps(x); }, 0);
    $('progress-fill').style.width = '0%';
    text('progress-text', t('st.progressText', { d: 0, t: total, p: 0 }));
  }

  // ---------- public ----------
  /** opts: { title, color, trainingName } */
  function load(entries, opts) {
    if (!engine) engine = new RWT.TimerEngine(hooks);
    session = Object.assign({ entries: JSON.parse(JSON.stringify(entries)) }, opts);
    currentEntryIndex = -1;
    lastSummary = null;
    lastSnapshot = null;
    clearAudio();
    clearVideo();
    $('wo-video-sound').hidden = false;
    engine.load(session.entries, { title: session.title, rate: settings().voice.rate });
    $('wo-none').hidden = true;
    $('wo-summary').hidden = true;
    $('wo-session').hidden = false;
    showEntry(0);
    renderReady();
    renderControls();
    renderVoiceWarning();
  }

  /** Short warning on the workout screen when no voice of the app language exists. */
  function renderVoiceWarning() {
    const p = $('wo-voice-missing');
    const miss = RWT.voiceManager.isMissing(RWT.i18n.speechLang());
    p.hidden = !miss;
    if (miss) p.textContent = t('t.voiceMissing', { lang: RWT.i18n.langName() });
  }

  function start() {
    if (!engine || engine.status !== 'ready') return;
    RWT.audioManager.unlock(); // user gesture: allow sound on mobile
    engine.start();
  }

  function isActive() { return !!(engine && engine.isActive()); }

  function confirmStop() {
    RWT.ui.confirm(t('dlg.stop'), t('dlg.stopText'), t('dlg.stopOk')).then(function (ok) {
      if (ok && engine) engine.stop();
    });
  }

  function restart() {
    const go = function () {
      if (engine.isActive()) {
        engine.dispose();
        RWT.audioManager.cleanup();
        RWT.voiceManager.cancel();
      }
      load(session.entries, session);
      start();
    };
    if (engine && engine.isActive()) {
      RWT.ui.confirm(t('dlg.restart'), t('dlg.restartText'), t('dlg.restartOk')).then(function (ok) { if (ok) go(); });
    } else go();
  }

  /** Re-draw texts after a language change. */
  function relabel() {
    if (!session) return;
    if (!$('wo-summary').hidden && lastSummary) { showSummary(lastSummary); return; }
    if (currentEntryIndex >= 0) showEntry(currentEntryIndex);
    syncVideo();
    renderVoiceWarning();
    if (engine.status === 'ready') renderReady();
    else if (engine.phase) {
      renderPhase(engine.phase, engine.holding);
      if (lastSnapshot) renderTick(engine.snapshot());
    }
    renderControls();
  }

  function init() {
    $('c-start').addEventListener('click', start);
    $('c-pause').addEventListener('click', function () { if (engine) engine.pause(); });
    $('c-resume').addEventListener('click', function () { RWT.audioManager.unlock(); if (engine) engine.resume(); });
    $('c-skip').addEventListener('click', function () {
      if (!engine) return;
      RWT.voiceManager.cancel();
      engine.skip();
    });
    $('wo-video-sound').addEventListener('click', function () {
      video.muted = !video.muted;
      syncVideo();
    });
    $('c-restart').addEventListener('click', restart);
    $('c-stop').addEventListener('click', confirmStop);
    $('sum-again').addEventListener('click', function () { load(session.entries, session); });

    const fsBtn = $('c-fullscreen');
    fsBtn.hidden = !(document.fullscreenEnabled && document.documentElement.requestFullscreen);
    fsBtn.addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      else document.documentElement.requestFullscreen().catch(function () {});
    });

    document.addEventListener('keydown', function (e) {
      if (RWT.navigation.current() !== 'workout' || !engine || document.querySelector('dialog[open]')) return;
      const tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY|AUDIO|VIDEO/.test(tag) && e.key === ' ') return;
      if (e.key === ' ') {
        e.preventDefault();
        if (engine.status === 'running') engine.pause();
        else if (engine.status === 'paused') { RWT.audioManager.unlock(); engine.resume(); }
        else if (engine.status === 'ready') start();
      } else if (/^[nNsS]$/.test(e.key)) {
        if (!engine.isActive()) return;
        RWT.voiceManager.cancel();
        engine.skip();
      }
    });

    // Catch up as soon as the app is visible again; re-take the screen wake lock.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && engine && engine.status === 'running') {
        engine.tick();
        requestWakeLock();
      }
    });
    window.addEventListener('beforeunload', function (e) {
      if (isActive()) { e.preventDefault(); e.returnValue = ''; }
    });
    RWT.i18n.onChange(relabel);
    RWT.voiceManager.onVoicesChanged(function () { if (session) renderVoiceWarning(); });
    renderControls();
  }

  RWT.workoutView = {
    init: init,
    load: load,
    isActive: isActive,
    stop: function () { if (isActive()) engine.stop(); },
  };
})((window.RWT = window.RWT || {}));
