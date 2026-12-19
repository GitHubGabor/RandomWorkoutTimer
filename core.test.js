// Node test of the core logic (no DOM). Run: node /home/user/tests/core.test.js <appDir>
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const dir = process.argv[2];
const ctx = { console, Math, JSON, Date, Number, Object, Array, Error, performance: { now: () => 0 } };
ctx.window = ctx;
vm.createContext(ctx);
['storage', 'statistics', 'intervalManager', 'timerEngine'].forEach((f) =>
  vm.runInContext(fs.readFileSync(path.join(dir, 'js', f + '.js'), 'utf8'), ctx, { filename: f })
);
const { storage, statistics: st, intervalManager: im, TimerEngine } = ctx.RWT;
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

const base = () => storage.createExercise({ name: 'Jumping Jack' });

test('Test 1 estimate 06:00–09:00', () => {
  const w = base();
  assert.strictEqual(st.formatRange(st.estimate(w)), '06:00 – 09:00');
});
test('Test 2 between only 05:51–08:45', () => {
  const w = base();
  w.intervals.before.enabled = false;
  w.intervals.between.enabled = true;
  assert.strictEqual(st.formatRange(st.estimate(w)), '05:51 – 08:45');
});
test('units convert to seconds', () => {
  const w = base(); w.workUnit = 'minutes'; w.workValue = 2; assert.strictEqual(st.workSeconds(w), 120);
  w.workUnit = 'hours'; w.workValue = 1; assert.strictEqual(st.workSeconds(w), 3600);
});
test('randomInt inclusive and in range', () => {
  const seen = new Set();
  for (let i = 0; i < 5000; i++) { const v = im.randomInt(9, 15); assert(v >= 9 && v <= 15 && Number.isInteger(v)); seen.add(v); }
  assert.strictEqual(seen.size, 7);
  assert.strictEqual(im.randomInt(0, 0), 0);
});

function allPhases(entries, t) {
  const seq = im.createSequence(entries, { transitionSec: t || 0 });
  const out = []; let p; while ((p = seq.next())) out.push(p); return out;
}

test('Test 3 sequence with all three options', () => {
  const w = base(); w.sets = 2; w.reps = 2;
  w.intervals.before = { enabled: true, min: 1, max: 2 };
  w.intervals.after = { enabled: true, min: 3, max: 4 };
  w.intervals.between = { enabled: true, min: 5, max: 6 };
  const types = allPhases([w]).map((p) => p.type).join(',');
  assert.strictEqual(types, [
    'before,work,after,between', 'before,work,after,between', 'before,work,after,between', 'before,work,after',
  ].join(','));
  const ph = allPhases([w]);
  ph.forEach((p) => { if (p.type === 'before') assert(p.duration >= 1 && p.duration <= 2); if (p.type === 'after') assert(p.duration >= 3 && p.duration <= 4); if (p.type === 'between') assert(p.duration >= 5 && p.duration <= 6); });
  const e = st.estimate(w); // N=4, W=3 → 12 + 4*1 + 4*3 + 3*5 = 43 ; max 12+8+16+18 = 54
  assert.deepStrictEqual([e.min, e.max], [43, 54]);
  // round/rep labels
  const works = ph.filter((p) => p.type === 'work').map((p) => p.set + '/' + p.rep).join(' ');
  assert.strictEqual(works, '1/1 1/2 2/1 2/2');
});

test('random extra work time and rest between sets', () => {
  const w = base(); w.sets = 3; w.reps = 2; w.intervals.before.enabled = false;
  w.workExtra = { enabled: true, min: 3, max: 7 }; w.intervals.setRest = { enabled: true, min: 30, max: 60 };
  const ph = allPhases([w]);
  assert.strictEqual(ph.map((p) => p.type).join(','), 'work,work,setRest,work,work,setRest,work,work');
  ph.filter((p) => p.type === 'work').forEach((p) => assert(p.duration >= 6 && p.duration <= 10));
  const e = st.estimate(w); // 6 reps × (3+3..3+7) + 2 × 30..60
  assert.strictEqual(e.min, 6 * 6 + 60); assert.strictEqual(e.max, 6 * 10 + 120);
});

test('remainingAfter matches brute force at every phase', () => {
  const w = base(); w.sets = 2; w.reps = 3;
  w.intervals.before = { enabled: true, min: 1, max: 2 };
  w.intervals.after = { enabled: false, min: 3, max: 4 };
  w.intervals.between = { enabled: true, min: 5, max: 9 };
  w.intervals.setRest = { enabled: true, min: 20, max: 40 }; w.workExtra = { enabled: true, min: 3, max: 7 };
  const w2 = base(); w2.sets = 1; w2.reps = 2; w2.intervals.after = { enabled: true, min: 2, max: 3 };
  const w3 = base(); w3.sets = 3; w3.reps = 1; w3.intervals.setRest = { enabled: true, min: 5, max: 5 }; w3._gap = 10;
  const entries = [w, w2, w3];
  const phases = allPhases(entries, 4);
  const range = (p) => {
    if (p.type === 'work') return st.workRange(entries[p.entryIndex]);
    if (p.type === 'next') return p.entryIndex === 2 ? [10, 10] : [4, 4];
    const it = entries[p.entryIndex].intervals[p.type]; return [it.min, it.max];
  };
  phases.forEach((p, i) => {
    let mn = 0, mx = 0; phases.slice(i + 1).forEach((q) => { const r = range(q); mn += r[0]; mx += r[1]; });
    const r = im.remainingAfter(entries, p, 4);
    assert.deepStrictEqual([r.min, r.max], [mn, mx], 'phase ' + i + ' ' + p.type);
  });
  const plan = st.estimatePlan(entries, 4);
  let mn = 0, mx = 0; phases.forEach((q) => { const r = range(q); mn += r[0]; mx += r[1]; });
  assert.deepStrictEqual([plan.min, plan.max], [mn, mx]);
});

// ---- engine with fake clock ----
function fakeEngine(hooks) {
  const clock = { t: 0, timers: new Map(), id: 0 };
  const eng = new TimerEngine(hooks || {}, {
    now: () => clock.t,
    setInterval: (fn) => { clock.timers.set(++clock.id, fn); return clock.id; },
    clearInterval: (id) => clock.timers.delete(id),
  });
  clock.advance = (ms) => { const end = clock.t + ms; while (clock.t < end) { clock.t = Math.min(end, clock.t + 100); clock.timers.forEach((fn) => fn()); } };
  return { eng, clock };
}

test('Test 4 pause/resume keeps remaining time, no new random value', () => {
  const w = base(); w.sets = 1; w.reps = 2;
  const phases = [];
  const { eng, clock } = fakeEngine({ onPhase: (e) => phases.push(e.phase) });
  eng.load([w]); eng.start();
  assert.strictEqual(eng.phase.type, 'before');
  const dur = eng.phase.duration;
  clock.advance(4000);
  eng.pause();
  assert.strictEqual(eng.phaseRemainingMs(), dur * 1000 - 4000);
  clock.t += 60000; // long pause
  assert.strictEqual(eng.phaseRemainingMs(), dur * 1000 - 4000);
  eng.resume();
  assert.strictEqual(eng.phase.duration, dur);
  assert.strictEqual(phases.length, 1);
  assert.strictEqual(clock.timers.size, 1, 'exactly one loop');
  clock.advance(dur * 1000 - 4000 + 50);
  assert.strictEqual(eng.phase.type, 'work');
  assert.strictEqual(Math.round(eng.elapsedMs()), dur * 1000 + 50);
});

test('no drift and correct completion; Test 1 actual within estimate', () => {
  const w = base();
  let summary = null;
  const { eng, clock } = fakeEngine({ onFinish: (s) => (summary = s) });
  eng.load([w], { title: 'T1' }); eng.start();
  clock.advance(10 * 60 * 1000);
  assert(summary, 'finished');
  assert.strictEqual(summary.status, 'completed');
  assert.strictEqual(summary.completedReps, 30);
  assert.strictEqual(summary.completedExercises, 1);
  assert(summary.elapsedSec >= 360 && summary.elapsedSec <= 540.2, 'elapsed ' + summary.elapsedSec);
  assert.strictEqual(clock.timers.size, 0, 'loop cleaned up');
});

test('background tab catch-up (one big late tick)', () => {
  const w = base(); w.intervals.before.enabled = false; // exact 90 s
  let summary = null, stale = 0;
  const { eng, clock } = fakeEngine({ onFinish: (s) => (summary = s), onPhase: (e) => e.stale && stale++ });
  eng.load([w]); eng.start();
  clock.t = 45500; eng.tick(); // 45.5 s → rep 16 in progress
  assert.strictEqual(eng.completedReps[0], 15);
  assert.strictEqual(eng.phase.repIndex, 15);
  assert(stale > 0);
  clock.t = 90000; eng.tick();
  assert(summary && summary.completedReps === 30);
});

test('skip waiting interval only; stop gives summary', () => {
  const w = base(); w.sets = 1; w.reps = 2;
  let summary = null;
  const { eng, clock } = fakeEngine({ onFinish: (s) => (summary = s) });
  eng.load([w]); eng.start();
  assert(eng.skip());
  assert.strictEqual(eng.phase.type, 'work');
  assert.strictEqual(eng.skip(), false);
  clock.advance(3000);
  assert.strictEqual(eng.phase.type, 'before');
  eng.pause(); assert(eng.skip()); assert.strictEqual(eng.status, 'paused'); assert.strictEqual(eng.phaseRemainingMs(), 3000);
  eng.resume();
  eng.stop();
  assert.strictEqual(summary.status, 'stopped');
  assert.strictEqual(summary.completedReps, 1);
  assert.strictEqual(clock.timers.size, 0);
});

test('Test 5 plan runs each entry with its own config', () => {
  const a = base(); a.sets = 1; a.reps = 2; a.workValue = 2; a.intervals.before.enabled = false;
  const b = base(); b.sets = 1; b.reps = 1; b.workValue = 5; b.intervals.before = { enabled: true, min: 0, max: 0 };
  const c = base(); c.sets = 2; c.reps = 1; c.workUnit = 'seconds'; c.workValue = 1; c.intervals.before.enabled = false; c.intervals.after = { enabled: true, min: 1, max: 1 };
  const log = []; let summary;
  const { eng, clock } = fakeEngine({ onPhase: (e) => log.push(e.phase.entryIndex + e.phase.type + e.phase.duration), onFinish: (s) => (summary = s) });
  eng.load([a, b, c], { transitionSec: 0 }); eng.start();
  clock.advance(60000);
  assert.strictEqual(log.join(' '), '0work2 0work2 1work5 2work1 2after1 2work1 2after1');
  assert.strictEqual(summary.completedReps, 5);
  assert.strictEqual(Math.round(summary.elapsedSec * 10) / 10, 13);
});

test('import validation and migration', () => {
  const data = storage.emptyData(); data.trainings.push(storage.createTraining({ name: 'Leg day', exercises: [base()] }));
  const back = storage.parseImport(storage.exportJSON(data));
  assert.strictEqual(back.trainings[0].exercises[0].name, 'Jumping Jack');
  assert.throws(() => storage.parseImport('{oops'), /not valid JSON/);
  assert.throws(() => storage.parseImport('{"app":"RandomWorkoutTimer","version":2}'), /no "trainings"/);
  const bad = JSON.parse(storage.exportJSON(data)); bad.trainings[0].exercises[0].sets = 'x';
  assert.throws(() => storage.parseImport(JSON.stringify(bad)), /Training #1, exercise #1: "sets" must be a number/);
  bad.trainings[0].exercises[0].sets = 3; bad.trainings[0].exercises[0].intervals.before.min = 20;
  assert.strictEqual(storage.parseImport(JSON.stringify(bad)).trainings[0].exercises[0].intervals.before.min, 20); // draft kept
  bad.trainings[0].exercises[0].workUnit = 'days';
  assert.throws(() => storage.parseImport(JSON.stringify(bad)), /workUnit/);
  // v1 data (version 1 workouts) → v2 training
  const v1 = { app: 'RandomWorkoutTimer', version: 1, settings: { transitionSec: 5 }, history: [], workouts: [
    { id: 'w1', workoutName: 'JJ Training', exerciseName: 'Jumping Jack', description: 'Jump', workValue: 3, workUnit: 'seconds', rounds: 4, reps: 10,
      intervals: { before: { enabled: true, min: 9, max: 15 }, after: { enabled: false, min: 9, max: 15 }, between: { enabled: false, min: 9, max: 15 } },
      metronome: { enabled: false, bpm: 60 }, media: { audioUrl: 'https://x.com/a.mp3', videoUrl: '', audioDuringWorkout: true },
      voice: { enabled: true, voiceURI: 'v1', rate: 1.2, speakDescription: true } } ] };
  const m = storage.parseImport(JSON.stringify(v1));
  assert.strictEqual(m.version, 2);
  const ex = m.trainings[0].exercises[0];
  assert.strictEqual(ex.name, 'Jumping Jack'); assert.strictEqual(ex.sets, 4); assert.strictEqual(m.trainings[0].transitionSec, 5);
  assert.strictEqual(ex.media.audioSource, 'url'); assert.strictEqual(ex.voice.readDescription, true);
  assert.strictEqual(m.settings.voice.uri, 'v1'); assert(ex.description.startsWith('JJ Training'));
  const v0 = storage.parseImport(JSON.stringify([{ workoutName: 'Old', exerciseName: 'Squat' }]));
  assert.strictEqual(v0.trainings[0].exercises[0].sets, 3);
});

test('PREPARE phase: fixed time, and hold until the voice finishes', () => {
  const w = base(); w.sets = 1; w.reps = 1; w.intervals.before.enabled = false; w.prepSec = 5;
  let speaking = true; const log = [];
  const { eng, clock } = fakeEngine({ holdPhase: () => speaking, onPhase: (e) => log.push(e.phase.type) });
  eng.load([w]); eng.start();
  assert.strictEqual(eng.phase.type, 'prepare');
  clock.advance(5000);
  assert.strictEqual(eng.phase.type, 'work', 'no voice wait → ends after 5 s');
  w.voice.readDescription = true; w.description = 'Stand tall and jump.'; w.prepSec = 2;
  const e2 = fakeEngine({ holdPhase: () => speaking });
  e2.eng.load([w]); e2.eng.start();
  e2.clock.advance(6000);
  assert.strictEqual(e2.eng.phase.type, 'prepare'); assert(e2.eng.holding);
  speaking = false; e2.clock.advance(100);
  assert.strictEqual(e2.eng.phase.type, 'work');
  assert.strictEqual(e2.eng.deadline, 6100 + 3000, 'work starts when the voice ends');
  // read-only prepare (0 s) still exists and estimate includes reading time
  w.prepSec = 0; const est = st.estimate(w, 1); assert(est.prep >= 3 && est.min === est.prep + 3);
  // remainingAfter during prepare = everything except prep
  assert.strictEqual(JSON.stringify(im.remainingAfter([w], { type: 'prepare', entryIndex: 0 }, 0, 1)), '{"min":3,"max":3}');
});

console.log(passed + ' tests passed');
