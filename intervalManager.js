/*
 * intervalManager.js
 * Random interval generation and the ordered phase sequence of a training session.
 *
 * For every exercise:
 *   [next]  (only from the 2nd exercise on, if the training has a transition pause)
 *   [prepare] (set time; or until the description has been read aloud)
 *   then for every repetition r (0 … N−1):
 *     [before] → work (+ random extra) → [after] → [between, only if r < N−1]
 *     → [setRest, only after the last repetition of a set, not after the last set]
 * Random values are drawn lazily, at the moment a phase is created, so pausing
 * never re-rolls a value (the engine keeps the phase object it already has).
 */
(function (RWT) {
  'use strict';

  const STAGES = ['before', 'work', 'after', 'between', 'setRest'];

  /** Random integer, both ends inclusive. */
  function randomInt(min, max, rng) {
    min = Math.ceil(min);
    max = Math.floor(max);
    if (max <= min) return min;
    return min + Math.floor((rng || Math.random)() * (max - min + 1));
  }

  function position(w, r) {
    const perSet = Math.max(w.reps | 0, 1);
    return { repIndex: r, set: Math.floor(r / perSet) + 1, rep: (r % perSet) + 1 };
  }

  function needsPrepare(w) {
    return (w.prepSec | 0) > 0 || !!(w.voice && w.voice.readDescription && w.description.trim());
  }

  /** Lazy sequence of phases. Returns { next() → phase | null }. */
  function createSequence(entries, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;
    const transitionSec = opts.transitionSec || 0;

    function* gen() {
      for (let ei = 0; ei < entries.length; ei++) {
        const w = entries[ei];
        const n = RWT.statistics.totalReps(w);
        const ws = RWT.statistics.workSeconds(w);
        if (ei > 0) {
          yield { type: 'next', entryIndex: ei, repIndex: -1, stageIdx: -2, set: 0, rep: 0, duration: RWT.statistics.gapBefore(w, ei, transitionSec) };
        }
        if (needsPrepare(w)) {
          const wait = !!(w.voice.readDescription && w.description.trim());
          yield { type: 'prepare', entryIndex: ei, repIndex: -1, stageIdx: -1, set: 0, rep: 0, duration: w.prepSec | 0, waitForVoice: wait };
        }
        for (let r = 0; r < n; r++) {
          const pos = position(w, r);
          for (let s = 0; s < STAGES.length; s++) {
            const type = STAGES[s];
            let duration;
            if (type === 'work') {
              const x = w.workExtra;
              duration = ws + (x && x.enabled ? randomInt(x.min, x.max, rng) : 0);
            } else {
              const it = w.intervals[type];
              if (!it || !it.enabled) continue;
              if (type === 'between' && r >= n - 1) continue;
              if (type === 'setRest' && !isSetEnd(w, r, n)) continue;
              duration = randomInt(it.min, it.max, rng);
            }
            yield Object.assign({ type: type, entryIndex: ei, stageIdx: s, duration: duration }, pos);
          }
        }
      }
    }

    const it = gen();
    return {
      next: function () {
        const r = it.next();
        return r.done ? null : r.value;
      },
    };
  }

  /** True after the last repetition of a set, except the very last set. */
  function isSetEnd(w, r, n) {
    const per = Math.max(w.reps | 0, 1);
    return (r + 1) % per === 0 && r < n - 1;
  }

  function stageRange(w, r, n, s) {
    const type = STAGES[s];
    if (type === 'work') return RWT.statistics.workRange(w);
    const it = w.intervals[type];
    if (!it || !it.enabled) return [0, 0];
    if (type === 'between' && r >= n - 1) return [0, 0];
    if (type === 'setRest' && !isSetEnd(w, r, n)) return [0, 0];
    return [it.min, it.max];
  }

  /**
   * Estimated {min,max} seconds of everything AFTER the given phase
   * (the engine adds the current phase's own remaining time).
   */
  function remainingAfter(entries, phase, transitionSec, rate) {
    let min = 0;
    let max = 0;
    const ei = phase.entryIndex;
    const w = entries[ei];
    if (phase.type === 'next' || phase.type === 'prepare') {
      const e = RWT.statistics.estimate(w, rate);
      min += e.min;
      max += e.max;
      if (phase.type === 'prepare') {
        min -= e.prep;
        max -= e.prep;
      }
    } else {
      const n = RWT.statistics.totalReps(w);
      const r = phase.repIndex;
      for (let s = phase.stageIdx + 1; s < STAGES.length; s++) {
        const rg = stageRange(w, r, n, s);
        min += rg[0];
        max += rg[1];
      }
      const k = n - 1 - r; // complete repetitions still to come
      if (k > 0) {
        const wr = RWT.statistics.workRange(w);
        min += k * wr[0];
        max += k * wr[1];
        const per = Math.max(w.reps | 0, 1);
        ['before', 'after', 'between', 'setRest'].forEach(function (key) {
          const it = w.intervals[key];
          if (!it || !it.enabled) return;
          let c = k;
          if (key === 'between') c = Math.max(n - 2 - r, 0);
          if (key === 'setRest') c = Math.max((w.sets | 0) - 1 - Math.floor((r + 1) / per), 0);
          min += c * it.min;
          max += c * it.max;
        });
      }
    }
    for (let j = ei + 1; j < entries.length; j++) {
      const e = RWT.statistics.estimate(entries[j], rate);
      const g = RWT.statistics.gapBefore(entries[j], j, transitionSec);
      min += e.min + g;
      max += e.max + g;
    }
    return { min: min, max: max };
  }

  RWT.intervalManager = {
    STAGES: STAGES,
    randomInt: randomInt,
    needsPrepare: needsPrepare,
    createSequence: createSequence,
    remainingAfter: remainingAfter,
  };
})((window.RWT = window.RWT || {}));
