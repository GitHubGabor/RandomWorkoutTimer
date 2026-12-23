/*
 * statistics.js
 * Duration estimates (min/max), time formatting and workout history.
 *
 *   N = sets × repetitions per set,  W = work seconds (+ random extra min…max)
 *   random rest between repetitions: sets × (reps − 1) times (only inside a set)
 *   fixed set rest: sets − 1 times
 *   Reading aloud can make a pause longer; a set without rest waits for the name.
 *   min = prep + N×Wmin + restCount×restMin + setRests×setRestSec   (max likewise)
 */
(function (RWT) {
  'use strict';

  const UNIT_SECONDS = { seconds: 1, minutes: 60, hours: 3600 };
  const HISTORY_LIMIT = 200;

  function workSeconds(w) {
    return Math.round((Number(w.workValue) || 0) * (UNIT_SECONDS[w.workUnit] || 1));
  }

  function totalReps(w) {
    return (w.sets | 0) * (w.reps | 0);
  }

  /** Rough reading time of a text: about 2.3 words per second at rate 1. */
  function speechSeconds(text, rate) {
    const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
    return words ? Math.ceil(words / (2.3 * (rate || 1))) + 1 : 0;
  }

  /*
   * "voice" below = what is read aloud: { rate, nameFirstSet, nameEverySet,
   * readDescription, announceRest, announceNext }, or nothing when the app is silent.
   */

  /**
   * PREPARE phase: the set time, or longer if the reading takes longer.
   * isNext = another exercise came before it ("Next exercise: … Rest now for … seconds.").
   */
  function prepSeconds(w, voice, isNext) {
    const set = w.prepSec | 0;
    if (!voice) return set;
    let words = '';
    if (isNext && voice.announceNext) words = 'next exercise ' + w.name + (set > 0 ? ' rest now for seconds' : '');
    else if (voice.nameFirstSet || voice.nameEverySet) words = w.name;
    if (voice.readDescription) words += ' ' + w.description;
    return Math.max(set, speechSeconds(words, voice.rate));
  }

  /** One pause between two sets: the set rest, or longer if the reading takes longer. */
  function setRestSeconds(w, voice) {
    const set = w.setRestSec | 0;
    if (!voice) return set;
    const words = (set > 0 && voice.announceRest ? 'rest ' : '') + (voice.nameEverySet ? w.name : '');
    return Math.max(set, speechSeconds(words, voice.rate));
  }

  /** Work phase length range in seconds: base work time + optional random extra. */
  function workRange(w) {
    const ws = workSeconds(w);
    const x = w.workExtra;
    return x && x.enabled ? [ws + x.min, ws + x.max] : [ws, ws];
  }

  /** Random rests between repetitions: only inside a set, never after its last repetition. */
  function repRestCount(w) {
    const n = totalReps(w);
    return n > 0 ? (w.sets | 0) * Math.max((w.reps | 0) - 1, 0) : 0;
  }

  /** Fixed rests between sets: after every set except the last. */
  function setRestCount(w) {
    return totalReps(w) > 0 ? Math.max((w.sets | 0) - 1, 0) : 0;
  }

  /** Estimate for one exercise, in seconds: { min, max, n, w, prep } (prep included). */
  function estimate(w, voice, isNext) {
    const n = totalReps(w);
    const ws = workSeconds(w);
    const wr = workRange(w);
    const prep = prepSeconds(w, voice, isNext);
    const sr = setRestCount(w) * setRestSeconds(w, voice);
    let min = n * wr[0] + prep + sr;
    let max = n * wr[1] + prep + sr;
    if (w.repRest && w.repRest.enabled) {
      const c = repRestCount(w);
      min += c * w.repRest.min;
      max += c * w.repRest.max;
    }
    return { min: min, max: max, n: n, w: ws, prep: prep };
  }

  /** Sum of the estimates of several exercises. */
  function estimatePlan(workouts, voice) {
    let min = 0;
    let max = 0;
    workouts.forEach(function (w, i) {
      const e = estimate(w, voice, i > 0);
      min += e.min;
      max += e.max;
    });
    return { min: min, max: max };
  }

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }

  /** 75 → "01:15", 3725 → "1:02:05" */
  function formatDuration(totalSec) {
    totalSec = Math.max(0, Math.round(totalSec));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
  }

  function formatRange(est) {
    return est.min === est.max ? formatDuration(est.min) : formatDuration(est.min) + ' – ' + formatDuration(est.max);
  }

  // ---------- history ----------
  function addHistory(data, entry) {
    data.history.unshift({
      id: RWT.storage.uid(),
      title: entry.title,
      color: entry.color || '',
      completedAt: new Date().toISOString(),
      durationSec: Math.round(entry.durationSec),
      status: entry.status,
      completedReps: entry.completedReps,
      totalReps: entry.totalReps,
    });
    if (data.history.length > HISTORY_LIMIT) data.history.length = HISTORY_LIMIT;
  }

  RWT.statistics = {
    UNIT_SECONDS: UNIT_SECONDS,
    workSeconds: workSeconds,
    totalReps: totalReps,
    repRestCount: repRestCount,
    setRestCount: setRestCount,
    estimate: estimate,
    estimatePlan: estimatePlan,
    workRange: workRange,
    prepSeconds: prepSeconds,
    setRestSeconds: setRestSeconds,
    speechSeconds: speechSeconds,
    formatDuration: formatDuration,
    formatRange: formatRange,
    addHistory: addHistory,
  };
})((window.RWT = window.RWT || {}));
