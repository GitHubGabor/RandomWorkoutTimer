/*
 * timerEngine.js
 * Runs a workout session phase by phase using deadlines (absolute end times),
 * not by counting setInterval calls, so there is no accumulated drift.
 *
 *  - Each phase has a deadline. A phase that ends hands its deadline to the next
 *    phase as the start time, so late ticks never stretch the session.
 *  - Pause stores the exact remaining milliseconds; resume sets a new deadline.
 *  - Only one tick loop can exist (the old handle is always cleared first).
 *  - A phase with waitForVoice (prepare, setRest, speak) may "hold" past its
 *    deadline until hooks.holdPhase(phase) says the voice has finished.
 *  - skip() jumps one step forward (work, rest or exercise); a skipped
 *    repetition counts as done, so the progress moves with it.
 *  - jumpTo() goes to the start of any exercise; what was skipped does not count
 *    as done, and an exercise that starts again counts from zero.
 *  - The engine knows nothing about the DOM; the UI listens through hooks.
 */
(function (RWT) {
  'use strict';

  const WAITING = { rest: true, setRest: true, prepare: true };
  const TICK_MS = 100;
  const LATE_MS = 1000; // a zero-length phase is "stale" only when it is this late
  const MAX_HOLD_MS = 10 * 60 * 1000; // a phase waits for the voice at most this long

  function TimerEngine(hooks, opts) {
    this.hooks = hooks || {};
    opts = opts || {};
    this.now = opts.now || function () { return performance.now(); };
    this._setInterval = opts.setInterval || window.setInterval.bind(window);
    this._clearInterval = opts.clearInterval || window.clearInterval.bind(window);
    this.rng = opts.rng;
    this.status = 'idle'; // idle | ready | running | paused | completed | stopped
    this._loop = null;
  }

  TimerEngine.isWaiting = function (phase) {
    return !!(phase && WAITING[phase.type]);
  };

  TimerEngine.prototype._emit = function (name, payload) {
    if (typeof this.hooks[name] === 'function') {
      try {
        this.hooks[name](payload, this);
      } catch (e) {
        if (window.console) console.error('Hook ' + name + ' failed:', e);
      }
    }
  };

  /**
   * Prepare a session (does not start it). entries = array of workout objects.
   * opts: { title, voice: function → what is read aloud (or null),
   *         startIndex, completedReps, elapsedMs (to continue an unfinished training) }
   */
  TimerEngine.prototype.load = function (entries, opts) {
    this._stopLoop();
    opts = opts || {};
    this.entries = entries.map(function (w) { return JSON.parse(JSON.stringify(w)); }); // snapshot
    this.title = opts.title || '';
    this.voice = opts.voice || function () { return null; };
    this.holding = false;
    this._sequenceFrom(opts.startIndex || 0);
    this.phase = null;
    this.deadline = 0;
    this.remainingMs = 0;
    this.activeMs = opts.elapsedMs || 0;
    this.activeSince = 0;
    const done = opts.completedReps || [];
    this.completedReps = this.entries.map(function (w, i) { return Math.min(done[i] || 0, RWT.statistics.totalReps(w)); });
    this.status = 'ready';
    this._emit('onState', this.status);
  };

  /** New phase sequence that begins with exercise i. */
  TimerEngine.prototype._sequenceFrom = function (i) {
    this.startIndex = i;
    this._entry = -1; // the exercise being done (set by _advance)
    this.sequence = RWT.intervalManager.createSequence(this.entries, { rng: this.rng, voice: this.voice, from: i });
  };

  TimerEngine.prototype.isActive = function () {
    return this.status === 'running' || this.status === 'paused';
  };

  TimerEngine.prototype.start = function () {
    if (this.status !== 'ready') return false;
    const t = this.now();
    this.status = 'running';
    this.activeSince = t;
    this._emit('onState', this.status);
    this._advance(t, t);
    if (this.status === 'running') this._startLoop();
    return true;
  };

  /** Move to the next non-empty phase. startAt = when the new phase begins. */
  TimerEngine.prototype._advance = function (startAt, nowT) {
    for (;;) {
      const p = this.sequence.next();
      if (!p) {
        this.phase = null;
        this._complete();
        return;
      }
      if (p.entryIndex !== this._entry) { // an exercise begins: count it from zero
        this._entry = p.entryIndex;
        this.completedReps[p.entryIndex] = 0;
      }
      if (p.duration <= 0 && !p.waitForVoice) {
        if (p.type === 'work') this.completedReps[p.entryIndex]++;
        continue; // zero-length waits are skipped instantly
      }
      this.phase = p;
      this.holding = false;
      this.phaseStart = startAt;
      this.deadline = startAt + p.duration * 1000;
      // "stale" = this phase is already over (tab was in the background) → UI should stay quiet
      this._emit('onPhase', { phase: p, stale: nowT >= this.deadline + (p.duration > 0 ? 0 : LATE_MS) });
      return;
    }
  };

  TimerEngine.prototype._finishPhase = function () {
    if (this.phase && this.phase.type === 'work') this.completedReps[this.phase.entryIndex]++;
  };

  TimerEngine.prototype.tick = function () {
    if (this.status !== 'running') return;
    const t = this.now();
    let guard = 0;
    while (this.status === 'running' && this.phase && t >= this.deadline && guard++ < 100000) {
      const p = this.phase;
      if (p.waitForVoice && t - this.deadline < MAX_HOLD_MS && typeof this.hooks.holdPhase === 'function' && this.hooks.holdPhase(p)) {
        this.holding = true; // keep waiting for the voice
        break;
      }
      const startAt = this.holding ? t : this.deadline; // after a hold the next phase starts now
      this._finishPhase();
      this._advance(startAt, t);
    }
    if (this.status === 'running') this._emit('onTick', this.snapshot());
  };

  TimerEngine.prototype._startLoop = function () {
    this._stopLoop();
    const self = this;
    this._loop = this._setInterval(function () { self.tick(); }, TICK_MS);
  };

  TimerEngine.prototype._stopLoop = function () {
    if (this._loop !== null) {
      this._clearInterval(this._loop);
      this._loop = null;
    }
  };

  TimerEngine.prototype.pause = function () {
    if (this.status !== 'running') return false;
    this.tick(); // settle any phase that just ended
    if (this.status !== 'running') return false;
    const t = this.now();
    this.remainingMs = Math.max(0, this.deadline - t);
    this.activeMs += t - this.activeSince;
    this.status = 'paused';
    this._stopLoop();
    this._emit('onState', this.status);
    this._emit('onTick', this.snapshot());
    return true;
  };

  TimerEngine.prototype.resume = function () {
    if (this.status !== 'paused') return false;
    const t = this.now();
    this.deadline = t + this.remainingMs; // same phase, same remaining time, no new random value
    this.phaseStart = this.deadline - this.phase.duration * 1000;
    this.activeSince = t;
    this.status = 'running';
    this._emit('onState', this.status);
    this._startLoop();
    this.tick();
    return true;
  };

  /** The phase that comes after the current one (null = the end). */
  TimerEngine.prototype.upcoming = function () {
    return this.sequence ? this.sequence.peek() : null;
  };

  /** Jump to the next step (work, rest or the next exercise). */
  TimerEngine.prototype.skip = function () {
    if (!this.isActive() || !this.phase) return false;
    const t = this.now();
    const wasPaused = this.status === 'paused';
    this._finishPhase(); // a skipped repetition counts as done
    this._advance(t, t);
    this._afterJump(wasPaused);
    return true;
  };

  /** Go to the start of exercise i. Before START it only sets where to begin. */
  TimerEngine.prototype.jumpTo = function (i) {
    if (!(i >= 0 && i < this.entries.length)) return false;
    if (this.status === 'ready') { this._sequenceFrom(i); return true; }
    if (!this.isActive()) return false;
    const t = this.now();
    const wasPaused = this.status === 'paused';
    this._sequenceFrom(i);
    this._advance(t, t);
    this._afterJump(wasPaused);
    return true;
  };

  TimerEngine.prototype._afterJump = function (wasPaused) {
    if (wasPaused && this.phase && this.status === 'paused') {
      this.remainingMs = this.phase.duration * 1000;
    }
    if (this.status === 'running' || this.status === 'paused') this._emit('onTick', this.snapshot());
  };

  TimerEngine.prototype.stop = function () {
    if (!this.isActive()) return false;
    if (this.status === 'running') this.activeMs += this.now() - this.activeSince;
    this.status = 'stopped';
    this._stopLoop();
    this._emit('onState', this.status);
    this._emit('onFinish', this.summary());
    return true;
  };

  TimerEngine.prototype._complete = function () {
    if (this.status === 'running') this.activeMs += this.now() - this.activeSince;
    this.status = 'completed';
    this._stopLoop();
    this._emit('onState', this.status);
    this._emit('onFinish', this.summary());
  };

  /** Full reset: drop the current session. */
  TimerEngine.prototype.dispose = function () {
    this._stopLoop();
    this.status = 'idle';
    this.phase = null;
  };

  TimerEngine.prototype.elapsedMs = function () {
    return this.activeMs + (this.status === 'running' ? this.now() - this.activeSince : 0);
  };

  TimerEngine.prototype.phaseRemainingMs = function () {
    if (!this.phase) return 0;
    if (this.status === 'paused') return this.remainingMs;
    if (this.status === 'running') return Math.max(0, this.deadline - this.now());
    return 0;
  };

  TimerEngine.prototype.snapshot = function () {
    const p = this.phase;
    const remMs = this.phaseRemainingMs();
    let rest = { min: 0, max: 0 };
    if (p) rest = RWT.intervalManager.remainingAfter(this.entries, p, this.voice());
    const done = this.completedReps.reduce(function (a, b) { return a + b; }, 0);
    const total = this.entries.reduce(function (a, w) { return a + RWT.statistics.totalReps(w); }, 0);
    return {
      status: this.status,
      phase: p,
      entry: p ? this.entries[p.entryIndex] : null,
      phaseRemainingMs: remMs,
      phaseDurationMs: p ? p.duration * 1000 : 0,
      elapsedMs: this.elapsedMs(),
      remainingMin: remMs / 1000 + rest.min,
      remainingMax: remMs / 1000 + rest.max,
      holding: this.holding,
      completedReps: done,
      totalReps: total,
    };
  };

  TimerEngine.prototype.summary = function () {
    const self = this;
    const voice = this.voice();
    const entries = this.entries.map(function (w, i) {
      const reps = Math.max(w.reps | 0, 1);
      const done = self.completedReps[i];
      return {
        name: w.name,
        color: w.color,
        completedReps: done,
        totalReps: RWT.statistics.totalReps(w),
        completedSets: Math.floor(done / reps),
        totalSets: w.sets,
        estimate: RWT.statistics.estimate(w, voice, i > 0),
      };
    });
    const totalDone = entries.reduce(function (a, e) { return a + e.completedReps; }, 0);
    const totalReps = entries.reduce(function (a, e) { return a + e.totalReps; }, 0);
    return {
      title: this.title,
      status: this.status,
      elapsedSec: this.activeMs / 1000,
      entries: entries,
      completedReps: totalDone,
      totalReps: totalReps,
      completedExercises: entries.filter(function (e) { return e.totalReps > 0 && e.completedReps === e.totalReps; }).length,
      estimate: RWT.statistics.estimatePlan(this.entries, voice),
    };
  };

  RWT.TimerEngine = TimerEngine;
})((window.RWT = window.RWT || {}));
