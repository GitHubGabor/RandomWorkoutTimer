/*
 * voiceManager.js
 * Text-to-speech with the browser SpeechSynthesis API, in the app language.
 *  - speak() cancels what is being said first (no overlapping voices).
 *  - Long texts are split into sentences: Chrome stops long utterances.
 *  - isBusy() tells the timer when a PREPARE reading has finished.
 * If speech is not supported, every call is a harmless no-op.
 */
(function (RWT) {
  'use strict';

  const synth = window.speechSynthesis || null;
  const listeners = [];
  let voices = [];
  let pending = 0;
  let busyUntil = 0; // safety limit in case the browser never reports "end"
  let token = 0;

  function isSupported() {
    return !!(synth && window.SpeechSynthesisUtterance);
  }

  function refresh() {
    if (!isSupported()) return;
    voices = synth.getVoices() || [];
    listeners.forEach(function (fn) { fn(voices); });
  }

  if (isSupported()) {
    refresh();
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', refresh);
    else synth.onvoiceschanged = refresh;
  }

  /** Voices whose language matches e.g. 'hu-HU' (by the first two letters). */
  function voicesFor(lang) {
    const p = (lang || '').slice(0, 2).toLowerCase();
    return voices.filter(function (v) { return (v.lang || '').slice(0, 2).toLowerCase() === p; });
  }

  function pickVoice(lang, uri) {
    const list = voicesFor(lang);
    const chosen = list.find(function (v) { return v.voiceURI === uri; });
    if (chosen) return chosen;
    const exact = list.filter(function (v) { return (v.lang || '').replace('_', '-').toLowerCase() === lang.toLowerCase(); });
    return exact.find(function (v) { return v.localService; }) || exact[0] || list.find(function (v) { return v.localService; }) || list[0] || null;
  }

  function chunks(text) {
    return text
      .replace(/([.!?;:])\s+/g, '$1\n') // no regex look-behind: older iOS Safari lacks it
      .split(/\n+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean)
      .reduce(function (out, s) {
        // keep pieces under ~180 characters
        while (s.length > 180) {
          const cut = s.lastIndexOf(' ', 180) > 40 ? s.lastIndexOf(' ', 180) : 180;
          out.push(s.slice(0, cut));
          s = s.slice(cut).trim();
        }
        if (s) out.push(s);
        return out;
      }, []);
  }

  /** opts: { lang: 'hu-HU', uri, rate } */
  function speak(text, opts) {
    if (!isSupported() || !text) return;
    opts = opts || {};
    cancel();
    const my = ++token;
    const lang = opts.lang || 'en-US';
    const voice = pickVoice(lang, opts.uri);
    const rate = Math.min(Math.max(opts.rate || 1, 0.5), 2);
    const parts = chunks(String(text));
    pending = parts.length;
    busyUntil = Date.now() + (RWT.statistics ? RWT.statistics.speechSeconds(text, rate) * 2000 : 30000) + 4000;
    parts.forEach(function (part) {
      try {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = voice ? voice.lang : lang;
        if (voice) u.voice = voice;
        u.rate = rate;
        u.onend = u.onerror = function () { if (my === token && pending > 0) pending--; };
        synth.speak(u);
      } catch (e) { pending = 0; }
    });
  }

  function cancel() {
    token++;
    pending = 0;
    if (isSupported()) { try { synth.cancel(); } catch (e) { /* ignore */ } }
  }

  /** True while something is still being read aloud. */
  function isBusy() {
    if (!isSupported() || pending <= 0) return false;
    if (Date.now() > busyUntil) { pending = 0; return false; }
    return true;
  }

  RWT.voiceManager = {
    isSupported: isSupported,
    getVoices: function () { return voices.slice(); },
    voicesFor: voicesFor,
    pickVoice: pickVoice,
    onVoicesChanged: function (fn) { listeners.push(fn); },
    speak: speak,
    cancel: cancel,
    isBusy: isBusy,
  };
})((window.RWT = window.RWT || {}));
