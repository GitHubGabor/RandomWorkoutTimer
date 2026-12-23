/*
 * audioManager.js
 * All sound is generated with the Web Audio API (no sound files):
 *   - 10 signal sounds (bell, gong, drum, horn …) + countdown beeps
 *   - the metronome (look-ahead scheduler, steady even when timers jitter)
 * Plus safe embedding of audio/video/Spotify links.
 *
 * Mobile notes:
 *   - iOS/Android only allow sound after a user gesture: unlock() is called on
 *     the first tap anywhere and again on START.
 *   - iOS 17+: navigator.audioSession.type = 'playback' lets sounds play even
 *     when the ring/silent switch is on silent.
 *   - The context is resumed when the app comes back to the foreground.
 * Every function fails quietly without support, so the timer keeps working.
 */
(function (RWT) {
  'use strict';

  let ctx = null;
  let master = null;
  let volume = 0.9;
  let noiseBuf = null;
  let metro = null;
  let beat = 0; // beats since resetMetronome(): the accent keeps its rhythm between repetitions

  const SOUND_IDS = ['beep', 'bell', 'boxing', 'gong', 'drum', 'horn', 'whistle', 'chime', 'clap', 'airhorn', 'buzzer', 'triangle', 'woodblock'];

  function getCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) { /* not supported */ }
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      try { ctx = new AC(); } catch (e2) { return null; }
    }
    // compressor = louder, cleaner sound on small phone speakers
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(comp).connect(ctx.destination);
    return ctx;
  }

  /** Call from a tap/click. Plays one silent sample, which unlocks iOS audio. */
  function unlock() {
    const c = getCtx();
    if (!c) return;
    if (c.state !== 'running') c.resume().catch(function () {});
    try {
      const b = c.createBuffer(1, 1, 22050);
      const s = c.createBufferSource();
      s.buffer = b;
      s.connect(c.destination);
      s.start(0);
    } catch (e) { /* ignore */ }
  }

  function installAutoUnlock() {
    const once = function () { unlock(); };
    ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, once, { passive: true, capture: true });
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') ctx.resume().catch(function () {});
    });
  }

  function setVolume(v) {
    volume = Math.min(Math.max(v, 0), 1);
    if (master) master.gain.value = volume;
  }

  // ---------- building blocks ----------
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function osc(type, freq, t, peak, attack, decay, dest) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    env(g, t, peak, attack, decay);
    o.connect(g).connect(dest || master);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
    return o;
  }

  function noise(t, dur, peak, filterType, freq, q) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q || 1;
    const g = ctx.createGain();
    env(g, t, peak, 0.002, dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  function bellTone(base, t, peak, decay) {
    [[1, 1], [2.76, 0.45], [5.4, 0.25], [8.93, 0.12]].forEach(function (p) {
      osc('sine', base * p[0], t, peak * p[1], 0.003, decay / Math.sqrt(p[0]));
    });
  }

  // ---------- the 10 sounds (+ countdown tick) ----------
  const SOUNDS = {
    beep: function (t) { osc('square', 880, t, 0.25, 0.005, 0.18); osc('square', 880, t + 0.25, 0.25, 0.005, 0.18); },
    bell: function (t) { bellTone(880, t, 0.5, 1.6); },
    boxing: function (t) { for (let i = 0; i < 3; i++) bellTone(1250, t + i * 0.22, 0.45, 0.6); },
    gong: function (t) {
      [[1, 0.6], [1.48, 0.35], [2.09, 0.25], [2.71, 0.18], [3.3, 0.1]].forEach(function (p) {
        const o = osc('sine', 98 * p[0], t, p[1], 0.04, 3.2);
        o.frequency.exponentialRampToValueAtTime(98 * p[0] * 0.985, t + 3);
      });
      noise(t, 0.15, 0.15, 'lowpass', 600);
    },
    drum: function (t) {
      [0, 0.18, 0.36, 0.48].forEach(function (d, i) {
        const o = osc('sine', i === 3 ? 180 : 150, t + d, 0.9, 0.002, 0.3);
        o.frequency.exponentialRampToValueAtTime(45, t + d + 0.25);
        noise(t + d, 0.06, 0.2, 'highpass', 2000);
      });
    },
    horn: function (t) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(600, t);
      f.frequency.linearRampToValueAtTime(2200, t + 0.15);
      f.connect(master);
      [220, 277.2, 329.6].forEach(function (hz) { osc('sawtooth', hz, t, 0.18, 0.08, 1.1, f); });
    },
    whistle: function (t) {
      [[0, 0.18], [0.28, 0.5]].forEach(function (p) {
        const o = osc('sine', 2800, t + p[0], 0.35, 0.01, p[1]);
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = 28;
        lg.gain.value = 90;
        lfo.connect(lg).connect(o.frequency);
        lfo.start(t + p[0]);
        lfo.stop(t + p[0] + p[1] + 0.05);
      });
    },
    chime: function (t) {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (hz, i) {
        osc('triangle', hz, t + i * 0.12, 0.35, 0.005, 0.9);
      });
    },
    clap: function (t) {
      [0, 0.25, 0.5].forEach(function (d) {
        [0, 0.012, 0.024].forEach(function (x) { noise(t + d + x, 0.09, 0.6, 'bandpass', 1400, 1.2); });
      });
    },
    airhorn: function (t) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2500;
      f.connect(master);
      [466, 470, 233].forEach(function (hz) { osc('sawtooth', hz, t, 0.16, 0.03, 0.9, f); });
      [466, 470].forEach(function (hz) { osc('sawtooth', hz, t + 1.0, 0.16, 0.03, 0.5, f); });
    },
    buzzer: function (t) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1800;
      f.connect(master);
      osc('square', 196, t, 0.22, 0.01, 0.9, f);
      osc('sawtooth', 200, t, 0.18, 0.01, 0.9, f);
    },
    triangle: function (t) {
      [0, 0.18].forEach(function (d) {
        [[1, 0.35], [2.7, 0.18], [5.1, 0.1]].forEach(function (p) { osc('sine', 1760 * p[0], t + d, p[1], 0.002, 1.8 / p[0]); });
      });
    },
    woodblock: function (t) {
      [0, 0.16].forEach(function (d) {
        const o = osc('sine', 820, t + d, 0.7, 0.001, 0.08);
        o.frequency.exponentialRampToValueAtTime(600, t + d + 0.07);
        noise(t + d, 0.03, 0.3, 'bandpass', 2400, 3);
      });
    },
    count: function (t) { osc('sine', 660, t, 0.4, 0.003, 0.12); },
    countLast: function (t) { osc('sine', 990, t, 0.45, 0.003, 0.2); },
  };

  /** Play a sound by id ('none' or unknown = silent). */
  function play(id) {
    if (!id || id === 'none' || !SOUNDS[id]) return;
    const c = getCtx();
    if (!c) return;
    if (c.state !== 'running') c.resume().catch(function () {});
    try { SOUNDS[id](c.currentTime + 0.02); } catch (e) { /* ignore */ }
  }

  // ---------- metronome ----------
  /** The next beat is the first one again (with the different sound). */
  function resetMetronome() { beat = 0; }

  /** Every accent-th beat has a different sound; accent 1 = all beats are the same. */
  function startMetronome(bpm, accent) {
    stopMetronome();
    const c = getCtx();
    if (!c) return;
    const interval = 60 / Math.min(Math.max(bpm || 60, 20), 300);
    metro = { interval: interval, nextTime: c.currentTime + 0.05, planned: [], timer: null };
    function schedule() {
      if (!metro) return;
      while (metro.nextTime < c.currentTime + 0.15) {
        const high = accent > 1 && beat % accent === 0;
        const node = osc('square', high ? 1600 : 1100, metro.nextTime, 0.18, 0.001, 0.035);
        metro.planned.push({ node: node, time: metro.nextTime });
        metro.nextTime += metro.interval;
        beat++;
      }
      metro.planned = metro.planned.filter(function (b) { return b.time > c.currentTime; });
    }
    schedule();
    metro.timer = window.setInterval(schedule, 25);
  }

  function stopMetronome() {
    if (metro) {
      window.clearInterval(metro.timer);
      // beats planned ahead must not sound (or count) after the stop
      metro.planned.forEach(function (b) {
        if (b.time <= ctx.currentTime) return;
        b.node.disconnect();
        beat--;
      });
      metro = null;
    }
  }

  // ---------- links ----------
  function safeUrl(text) {
    if (!text || typeof text !== 'string') return null;
    try {
      const u = new URL(text.trim());
      return u.protocol === 'http:' || u.protocol === 'https:' ? u : null;
    } catch (e) {
      return null;
    }
  }

  const AUDIO_EXT = /\.(mp3|ogg|oga|wav|m4a|aac|flac|opus|weba)$/i;
  const VIDEO_EXT = /\.(mp4|webm|ogv|mov|m4v)$/i;

  /** { kind: 'audio'|'video'|'youtube'|'vimeo'|'spotify'|'link'|'invalid', url, embed } */
  function classifyUrl(text, wanted) {
    const sp = typeof text === 'string' && text.trim().match(/^spotify:(track|album|playlist|episode|show|artist):([A-Za-z0-9]+)$/);
    if (sp) return { kind: 'spotify', url: 'https://open.spotify.com/' + sp[1] + '/' + sp[2], embed: 'https://open.spotify.com/embed/' + sp[1] + '/' + sp[2] };
    const u = safeUrl(text);
    if (!u) return { kind: 'invalid' };
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'open.spotify.com') {
      const m = u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/);
      if (m) return { kind: 'spotify', url: u.href, embed: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2] };
    }
    if (wanted === 'video') {
      let id = null;
      if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
      else if (/(^|\.)youtube(-nocookie)?\.com$/.test(host)) {
        id = u.searchParams.get('v');
        const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{6,})/);
        if (!id && m) id = m[2];
      }
      if (id && /^[\w-]{6,}$/.test(id)) return { kind: 'youtube', url: u.href, embed: 'https://www.youtube-nocookie.com/embed/' + id };
      if (host === 'vimeo.com' || host === 'player.vimeo.com') {
        const m = u.pathname.match(/(\d{6,})/);
        if (m) return { kind: 'vimeo', url: u.href, embed: 'https://player.vimeo.com/video/' + m[1] };
      }
      if (VIDEO_EXT.test(u.pathname)) return { kind: 'video', url: u.href };
      return { kind: 'link', url: u.href };
    }
    if (AUDIO_EXT.test(u.pathname)) return { kind: 'audio', url: u.href };
    return { kind: 'link', url: u.href };
  }

  function t(k, p) { return RWT.i18n.t(k, p); }

  function linkEl(url, note) {
    const wrap = document.createElement('p');
    wrap.className = 'media-fallback';
    if (note) wrap.appendChild(document.createTextNode(note + ' '));
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = t('media.openLink');
    wrap.appendChild(a);
    return wrap;
  }

  function hint(text) {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = text;
    return p;
  }

  /** A player for a blob/object URL (file from the device). */
  function audioPlayer(src, container) {
    const el = document.createElement('audio');
    el.controls = true;
    el.preload = 'metadata';
    el.src = src;
    el.addEventListener('error', function () {
      if (!el.isConnected) return;
      container.textContent = '';
      container.appendChild(hint(t('media.cantPlay')));
    });
    return el;
  }

  /**
   * Fill `container` with a player for the link. Unsupported links become a plain link.
   * Videos never autoplay. Returns the kind that was rendered.
   */
  function renderMedia(container, text, wanted) {
    container.textContent = '';
    if (!text || !text.trim()) return 'none';
    const info = classifyUrl(text, wanted);
    if (info.kind === 'invalid') {
      const p = document.createElement('p');
      p.className = 'field-error';
      p.textContent = t('media.notValid');
      container.appendChild(p);
      return 'invalid';
    }
    if (info.kind === 'link') {
      container.appendChild(linkEl(info.url, wanted === 'video' ? t('media.notVideo') : t('media.notAudio')));
      return 'link';
    }
    if (info.kind === 'youtube' || info.kind === 'vimeo' || info.kind === 'spotify') {
      const f = document.createElement('iframe');
      f.src = info.embed;
      f.title = info.kind === 'spotify' ? 'Spotify' : 'Video';
      f.loading = 'lazy';
      f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
      f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.className = info.kind === 'spotify' ? 'media-spotify' : 'media-frame';
      container.appendChild(f);
      if (info.kind === 'spotify') container.appendChild(hint(t('media.spotifyHint')));
      container.appendChild(linkEl(info.url, ''));
      return info.kind;
    }
    let el;
    if (info.kind === 'audio') {
      el = audioPlayer(info.url, container);
    } else {
      el = document.createElement('video');
      el.controls = true;
      el.preload = 'metadata';
      el.playsInline = true;
      el.src = info.url;
      el.addEventListener('error', function () {
        if (!el.isConnected) return;
        container.textContent = '';
        container.appendChild(linkEl(info.url, t('media.cantPlay')));
      });
    }
    container.appendChild(el);
    return info.kind;
  }

  function cleanup() { stopMetronome(); }

  RWT.audioManager = {
    SOUND_IDS: SOUND_IDS,
    unlock: unlock,
    installAutoUnlock: installAutoUnlock,
    setVolume: setVolume,
    play: play,
    startMetronome: startMetronome,
    stopMetronome: stopMetronome,
    resetMetronome: resetMetronome,
    isMetronomeRunning: function () { return !!metro; },
    classifyUrl: classifyUrl,
    renderMedia: renderMedia,
    audioPlayer: audioPlayer,
    cleanup: cleanup,
    isSupported: function () { return !!(window.AudioContext || window.webkitAudioContext); },
  };
})((window.RWT = window.RWT || {}));
