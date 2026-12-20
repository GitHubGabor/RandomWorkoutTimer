/*
 * statistics.js
 * Duration estimates (min/max), time formatting and workout history.
 *
 *   N = sets × repetitions per set,  W = work seconds (+ random extra min…max)
 *   random rest between repetitions: sets × (reps − 1) times (only inside a set)
 *   fixed set rest: sets − 1 times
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

  /** PREPARE phase: the set time, or longer if the description is read aloud. */
  function prepSeconds(w, rate) {
    const set = w.prepSec | 0;
    if (w.voice && w.voice.readDescription && w.description.trim()) {
      return Math.max(set, speechSeconds(w.name + '. ' + w.description, rate));
    }
    return set;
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
  function estimate(w, rate) {
    const n = totalReps(w);
    const ws = workSeconds(w);
    const wr = workRange(w);
    const prep = prepSeconds(w, rate);
    const sr = setRestCount(w) * (w.setRestSec | 0);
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
  function estimatePlan(workouts, rate) {
    let min = 0;
    let max = 0;
    workouts.forEach(function (w) {
      const e = estimate(w, rate);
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
    speechSeconds: speechSeconds,
    formatDuration: formatDuration,
    formatRange: formatRange,
    addHistory: addHistory,
  };
})((window.RWT = window.RWT || {}));
