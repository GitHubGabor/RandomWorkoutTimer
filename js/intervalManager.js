/*
 * intervalManager.js
 * Random values and the ordered phase sequence of a training session.
 *
 * For every exercise:
 *   [prepare]  fixed pause before the exercise (the name is spoken; it lasts until
 *              the description has been read, if that is ticked)
 *   then for every repetition r (0 … N−1):
 *     work (+ random extra)
 *     → [rest]     random, only between two repetitions inside a set
 *     → [setRest]  fixed, after the last repetition of a set, not after the last set
 * Random values are drawn when a phase is created, so pausing never re-rolls a
 * value. peek() creates the next phase early (for the "Next: …" button label).
 */
(function (RWT) {
  'use strict';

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

  /** Lazy sequence of phases. Returns { next() → phase | null, peek() → phase | null }. */
  function createSequence(entries, opts) {
    opts = opts || {};
    const rng = opts.rng || Math.random;

    function* gen() {
      for (let ei = 0; ei < entries.length; ei++) {
        const w = entries[ei];
        const n = RWT.statistics.totalReps(w);
        const ws = RWT.statistics.workSeconds(w);
        const per = Math.max(w.reps | 0, 1);
        if (needsPrepare(w)) {
          const wait = !!(w.voice.readDescription && w.description.trim());
          yield { type: 'prepare', entryIndex: ei, repIndex: -1, set: 0, rep: 0, duration: w.prepSec | 0, waitForVoice: wait };
        }
        for (let r = 0; r < n; r++) {
          const pos = position(w, r);
          const x = w.workExtra;
          const work = ws + (x && x.enabled ? randomInt(x.min, x.max, rng) : 0);
          yield Object.assign({ type: 'work', entryIndex: ei, duration: work }, pos);
          const setEnd = (r + 1) % per === 0;
          if (!setEnd && w.repRest && w.repRest.enabled) {
            const d = randomInt(w.repRest.min, w.repRest.max, rng);
            if (d > 0) yield Object.assign({ type: 'rest', entryIndex: ei, duration: d }, pos);
          }
          if (setEnd && r < n - 1 && (w.setRestSec | 0) > 0) {
            yield Object.assign({ type: 'setRest', entryIndex: ei, duration: w.setRestSec | 0 }, pos);
          }
        }
      }
    }

    const it = gen();
    let buffered = false;
    let buf = null;
    function pull() {
      const r = it.next();
      return r.done ? null : r.value;
    }
    return {
      next: function () {
        if (buffered) { buffered = false; return buf; }
        return pull();
      },
      peek: function () {
        if (!buffered) { buf = pull(); buffered = true; }
        return buf;
      },
    };
  }

  /**
   * Seconds of the phases of exercise w that come after repetition r's work,
   * starting with the rests that follow repetition a (a = r → rests after r count).
   */
  function tail(w, r, a) {
    const n = RWT.statistics.totalReps(w);
    const per = Math.max(w.reps | 0, 1);
    const k = Math.max(n - 1 - r, 0); // work phases still to come
    const wr = RWT.statistics.workRange(w);
    let min = k * wr[0];
    let max = k * wr[1];
    if (a <= n - 1) {
      // repetitions j in [a, n−1] that end a set: (j + 1) is a multiple of per
      const ends = Math.floor(n / per) - Math.floor(a / per);
      const setRests = ends - 1; // the very last repetition ends the last set: no rest there
      const repRests = n - a - ends;
      min += setRests * (w.setRestSec | 0);
      max += setRests * (w.setRestSec | 0);
      if (w.repRest && w.repRest.enabled) {
        min += repRests * w.repRest.min;
        max += repRests * w.repRest.max;
      }
    }
    return { min: min, max: max };
  }

  /**
   * Estimated {min,max} seconds of everything AFTER the given phase
   * (the engine adds the current phase's own remaining time).
   */
  function remainingAfter(entries, phase, rate) {
    let min = 0;
    let max = 0;
    const ei = phase.entryIndex;
    const w = entries[ei];
    if (phase.type === 'prepare') {
      const e = RWT.statistics.estimate(w, rate);
      min += e.min - e.prep;
      max += e.max - e.prep;
    } else {
      const r = phase.repIndex;
      const x = tail(w, r, phase.type === 'work' ? r : r + 1);
      min += x.min;
      max += x.max;
    }
    for (let j = ei + 1; j < entries.length; j++) {
      const e = RWT.statistics.estimate(entries[j], rate);
      min += e.min;
      max += e.max;
    }
    return { min: min, max: max };
  }

  RWT.intervalManager = {
    randomInt: randomInt,
    needsPrepare: needsPrepare,
    createSequence: createSequence,
    remainingAfter: remainingAfter,
  };
})((window.RWT = window.RWT || {}));
