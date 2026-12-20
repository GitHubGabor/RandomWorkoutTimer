/*
 * voiceManager.js
 * Text-to-speech with the browser SpeechSynthesis API, in the app language.
 *  - speak() cancels what is being said first (no overlapping voices).
 *  - Long texts are split into sentences: Chrome stops long utterances.
 *  - isBusy() tells the timer when a PREPARE reading has finished.
 *  - Only a voice of the app language is used (hu-HU for Hungarian). If the
 *    device has none, nothing is read aloud and onMissing listeners are told,
 *    so Hungarian text is never read with an English voice.
 * If speech is not supported, every call is a harmless no-op.
 */
(function (RWT) {
  'use strict';

  const synth = window.speechSynthesis || null;
  const listeners = [];
  const missingListeners = [];
  let voices = [];
  let pending = 0;
  let busyUntil = 0; // safety limit in case the browser never reports "end"
  let token = 0;

  function isSupported() {
    return !!(synth && window.SpeechSynthesisUtterance);
  }

  /** Re-read the voice list; listeners hear about it only when it changed. */
  function refresh() {
    if (!isSupported()) return;
    const before = voices.length;
    voices = synth.getVoices() || [];
    if (voices.length !== before) listeners.forEach(function (fn) { fn(voices); });
  }

  if (isSupported()) {
    refresh();
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', refresh);
    else synth.onvoiceschanged = refresh;
  }

  // Voice names, for browsers that leave voice.lang empty (some Firefox / Linux voices).
  const NAME_HINTS = { hu: /hungar|magyar/i, de: /german|deutsch/i, en: /english/i };

  /** 'hu_HU', 'HU-hu', 'hu' → 'hu-hu' style, lower case. */
  function norm(l) { return String(l || '').replace(/_/g, '-').toLowerCase(); }

  /** Voices whose language matches e.g. 'hu-HU' (by the first two letters). */
  function voicesFor(lang) {
    const p = norm(lang).slice(0, 2);
    return voices.filter(function (v) {
      const vl = norm(v.lang);
      if (vl) return vl.slice(0, 2) === p;
      return !!(NAME_HINTS[p] && NAME_HINTS[p].test(v.name || ''));
    });
  }

  /** The chosen voice if it speaks this language, else the best voice for it, else null. */
  function pickVoice(lang, uri) {
    const list = voicesFor(lang);
    const chosen = list.find(function (v) { return v.voiceURI === uri; });
    if (chosen) return chosen;
    const exact = list.filter(function (v) { return norm(v.lang) === norm(lang); });
    return exact.find(function (v) { return v.localService; }) || exact[0] || list.find(function (v) { return v.localService; }) || list[0] || null;
  }

  /** True when the device lists voices but none for this language. */
  function isMissing(lang) {
    if (!isSupported()) return false;
    if (!voices.length) refresh();
    return voices.length > 0 && voicesFor(lang).length === 0;
  }

  /** Chrome fills the voice list a moment after the page loads: wait for it (max ms). */
  function waitForVoices(ms) {
    return new Promise(function (resolve) {
      if (voices.length) { resolve(); return; }
      let done = false;
      const finish = function () { if (!done) { done = true; resolve(); } };
      listeners.push(function () { if (voices.length) finish(); });
      window.setTimeout(function () { refresh(); finish(); }, ms);
    });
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
    const rate = Math.min(Math.max(opts.rate || 1, 0.5), 2);
    const parts = chunks(String(text));
    pending = parts.length;
    busyUntil = Date.now() + (RWT.statistics ? RWT.statistics.speechSeconds(text, rate) * 2000 : 30000) + 4000;
    if (!voices.length) refresh();
    if (!voices.length) {
      // list not loaded yet: wait a moment, then decide (never guess a wrong voice)
      waitForVoices(1200).then(function () { if (my === token) say(parts, lang, opts.uri, rate, my); });
      return;
    }
    say(parts, lang, opts.uri, rate, my);
  }

  function say(parts, lang, uri, rate, my) {
    const voice = pickVoice(lang, uri);
    if (!voice && voices.length) {
      // e.g. no Hungarian voice installed: stay silent instead of reading with an English voice
      pending = 0;
      missingListeners.forEach(function (fn) { fn(lang); });
      return;
    }
    // voice === null and no list at all: the browser never lists voices; let it choose by language
    parts.forEach(function (part) {
      try {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = voice && voice.lang ? voice.lang.replace(/_/g, '-') : lang;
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
    isMissing: isMissing,
    onMissing: function (fn) { missingListeners.push(fn); },
    onVoicesChanged: function (fn) { listeners.push(fn); },
    speak: speak,
    cancel: cancel,
    isBusy: isBusy,
  };
})((window.RWT = window.RWT || {}));
