// Node test of the core logic (no DOM). Run from the app folder: node tests/core.test.js .
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const dir = process.argv[2] || '.';
const ctx = { console, Math, JSON, Date, Number, Object, Array, Error, performance: { now: () => 0 } };
ctx.window = ctx;
vm.createContext(ctx);
['defaultPlan', 'storage', 'statistics', 'intervalManager', 'timerEngine'].forEach((f) =>
  vm.runInContext(fs.readFileSync(path.join(dir, 'js', f + '.js'), 'utf8'), ctx, { filename: f })
);
const { storage, statistics: st, intervalManager: im, TimerEngine } = ctx.RWT;
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

const base = () => storage.createExercise({ name: 'Jumping Jack', prepSec: 0, setRestSec: 0 });
const voiceOf = (on) => Object.assign({ rate: 1, nameFirstSet: false, nameEverySet: false, readDescription: false, announceRest: false, announceNext: false }, on);

test('estimate: 3×10 × 3 s = 01:30, with set rest and random parts', () => {
  const w = base();
  assert.strictEqual(st.formatRange(st.estimate(w)), '01:30');
  w.setRestSec = 30; // 2 set rests
  assert.strictEqual(st.formatRange(st.estimate(w)), '02:30');
  w.repRest = { enabled: true, min: 1, max: 3 }; // 3 sets × 9 rests = 27
  assert.strictEqual(st.repRestCount(w), 27);
  assert.deepStrictEqual([st.estimate(w).min, st.estimate(w).max], [150 + 27, 150 + 81]);
  w.workExtra = { enabled: true, min: 2, max: 4 }; // 30 reps
  assert.deepStrictEqual([st.estimate(w).min, st.estimate(w).max], [177 + 60, 231 + 120]);
  w.prepSec = 10;
  assert.strictEqual(st.estimate(w).min, 247);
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

function allPhases(entries) {
  const seq = im.createSequence(entries);
  const out = []; let p; while ((p = seq.next())) out.push(p); return out;
}

test('random rest only between reps inside a set; fixed set rest; prepare first', () => {
  const w = base(); w.sets = 2; w.reps = 3; w.prepSec = 5; w.setRestSec = 20;
  w.repRest = { enabled: true, min: 5, max: 6 };
  const ph = allPhases([w]);
  assert.strictEqual(ph.map((p) => p.type).join(','),
    'prepare,work,rest,work,rest,work,setRest,work,rest,work,rest,work');
  ph.forEach((p) => {
    if (p.type === 'rest') assert(p.duration >= 5 && p.duration <= 6);
    if (p.type === 'setRest') assert.strictEqual(p.duration, 20, 'set rest is fixed, no random part');
  });
  const works = ph.filter((p) => p.type === 'work').map((p) => p.set + '/' + p.rep).join(' ');
  assert.strictEqual(works, '1/1 1/2 1/3 2/1 2/2 2/3');
});

test('random extra work time; no rests when off', () => {
  const w = base(); w.sets = 3; w.reps = 2;
  w.workExtra = { enabled: true, min: 3, max: 7 };
  const ph = allPhases([w]);
  assert.strictEqual(ph.map((p) => p.type).join(','), 'work,work,work,work,work,work');
  ph.forEach((p) => assert(p.duration >= 6 && p.duration <= 10));
});

test('peek shows the next phase without skipping it', () => {
  const w = base(); w.sets = 1; w.reps = 2; w.repRest = { enabled: true, min: 4, max: 4 };
  const seq = im.createSequence([w]);
  assert.strictEqual(seq.next().type, 'work');
  const pk = seq.peek();
  assert.strictEqual(pk.type, 'rest');
  assert.strictEqual(seq.peek(), pk);
  assert.strictEqual(seq.next(), pk);
  assert.strictEqual(seq.next().type, 'work');
  assert.strictEqual(seq.peek(), null);
  assert.strictEqual(seq.next(), null);
});

test('remainingAfter matches brute force at every phase', () => {
  const w = base(); w.sets = 3; w.reps = 3; w.prepSec = 7; w.setRestSec = 20;
  w.repRest = { enabled: true, min: 5, max: 9 }; w.workExtra = { enabled: true, min: 3, max: 7 };
  const w2 = base(); w2.sets = 1; w2.reps = 2; w2.repRest = { enabled: true, min: 2, max: 3 };
  const w3 = base(); w3.sets = 3; w3.reps = 1; w3.setRestSec = 5; w3.prepSec = 10;
  const entries = [w, w2, w3];
  const phases = allPhases(entries);
  const range = (p) => {
    const e = entries[p.entryIndex];
    if (p.type === 'work') return st.workRange(e);
    if (p.type === 'rest') return [e.repRest.min, e.repRest.max];
    if (p.type === 'setRest') return [e.setRestSec, e.setRestSec];
    return [e.prepSec, e.prepSec];
  };
  phases.forEach((p, i) => {
    let mn = 0, mx = 0; phases.slice(i + 1).forEach((q) => { const r = range(q); mn += r[0]; mx += r[1]; });
    const r = im.remainingAfter(entries, p);
    assert.deepStrictEqual([r.min, r.max], [mn, mx], 'phase ' + i + ' ' + p.type);
  });
  const plan = st.estimatePlan(entries);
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

test('pause/resume keeps remaining time, no new random value', () => {
  const w = base(); w.sets = 1; w.reps = 2; w.repRest = { enabled: true, min: 9, max: 15 };
  const phases = [];
  const { eng, clock } = fakeEngine({ onPhase: (e) => phases.push(e.phase) });
  eng.load([w]); eng.start();
  clock.advance(3000);
  assert.strictEqual(eng.phase.type, 'rest');
  const dur = eng.phase.duration;
  clock.advance(4000);
  eng.pause();
  assert.strictEqual(eng.phaseRemainingMs(), dur * 1000 - 4000);
  clock.t += 60000; // long pause
  assert.strictEqual(eng.phaseRemainingMs(), dur * 1000 - 4000);
  eng.resume();
  assert.strictEqual(eng.phase.duration, dur);
  assert.strictEqual(phases.length, 2);
  assert.strictEqual(clock.timers.size, 1, 'exactly one loop');
  clock.advance(dur * 1000 - 4000 + 50);
  assert.strictEqual(eng.phase.type, 'work');
});

test('no drift and correct completion; actual within estimate', () => {
  const w = base(); w.setRestSec = 10; w.repRest = { enabled: true, min: 1, max: 4 };
  let summary = null;
  const { eng, clock } = fakeEngine({ onFinish: (s) => (summary = s) });
  eng.load([w], { title: 'T1' }); eng.start();
  clock.advance(10 * 60 * 1000);
  assert(summary, 'finished');
  assert.strictEqual(summary.status, 'completed');
  assert.strictEqual(summary.completedReps, 30);
  assert.strictEqual(summary.completedExercises, 1);
  const e = st.estimate(w);
  assert(summary.elapsedSec >= e.min && summary.elapsedSec <= e.max + 0.2, 'elapsed ' + summary.elapsedSec);
  assert.strictEqual(clock.timers.size, 0, 'loop cleaned up');
});

test('background tab catch-up (one big late tick)', () => {
  const w = base(); // exact 90 s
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

test('next button: one step forward through work, rests and exercises', () => {
  const a = base(); a.sets = 2; a.reps = 2; a.setRestSec = 30; a.repRest = { enabled: true, min: 5, max: 5 };
  const b = base(); b.name = 'Snow angel'; b.sets = 1; b.reps = 1; b.prepSec = 10;
  let summary = null;
  const { eng } = fakeEngine({ onFinish: (s) => (summary = s) });
  eng.load([a, b]); eng.start();
  const steps = [];
  while (eng.isActive()) {
    const up = eng.upcoming();
    steps.push(eng.phase.entryIndex + eng.phase.type + '>' + (up ? up.type : 'end'));
    eng.skip();
  }
  assert.strictEqual(steps.join(' '), '0work>rest 0rest>work 0work>setRest 0setRest>work 0work>rest 0rest>work 0work>prepare 1prepare>work 1work>end');
  assert.strictEqual(summary.status, 'completed');
  assert.strictEqual(summary.completedReps, 5, 'skipped reps count as done');
  // skipping while paused keeps the pause, with the new phase's full time
  const r = fakeEngine();
  r.eng.load([a]); r.eng.start(); r.clock.advance(1000); r.eng.pause();
  assert(r.eng.skip()); assert.strictEqual(r.eng.status, 'paused');
  assert.strictEqual(r.eng.phase.type, 'rest'); assert.strictEqual(r.eng.phaseRemainingMs(), 5000);
  assert.strictEqual(r.eng.completedReps[0], 1);
  r.eng.stop(); assert.strictEqual(r.clock.timers.size, 0);
});

test('plan runs each entry with its own config', () => {
  const a = base(); a.sets = 1; a.reps = 2; a.workValue = 2;
  const b = base(); b.sets = 1; b.reps = 1; b.workValue = 5; b.prepSec = 3;
  const c = base(); c.sets = 2; c.reps = 1; c.workValue = 1; c.setRestSec = 1;
  const log = []; let summary;
  const { eng, clock } = fakeEngine({ onPhase: (e) => log.push(e.phase.entryIndex + e.phase.type + e.phase.duration), onFinish: (s) => (summary = s) });
  eng.load([a, b, c]); eng.start();
  clock.advance(60000);
  assert.strictEqual(log.join(' '), '0work2 0work2 1prepare3 1work5 2work1 2setRest1 2work1');
  assert.strictEqual(summary.completedReps, 5);
  assert.strictEqual(Math.round(summary.elapsedSec * 10) / 10, 15);
});

test('import validation and migrations (v0, v1, v2 → v4)', () => {
  const data = storage.emptyData(); data.trainings.push(storage.createTraining({ name: 'Leg day', exercises: [base()] }));
  const back = storage.parseImport(storage.exportJSON(data));
  assert.strictEqual(back.version, 4);
  assert.strictEqual(back.trainings[0].exercises[0].name, 'Jumping Jack');
  assert.throws(() => storage.parseImport('{oops'), /not valid JSON/);
  assert.throws(() => storage.parseImport('{"app":"RandomWorkoutTimer","version":3}'), /no "trainings"/);
  const bad = JSON.parse(storage.exportJSON(data)); bad.trainings[0].exercises[0].sets = 'x';
  assert.throws(() => storage.parseImport(JSON.stringify(bad)), /Training #1, exercise #1: "sets" must be a number/);
  bad.trainings[0].exercises[0].sets = 3; bad.trainings[0].exercises[0].repRest.min = 20;
  assert.strictEqual(storage.parseImport(JSON.stringify(bad)).trainings[0].exercises[0].repRest.min, 20); // draft kept
  bad.trainings[0].exercises[0].workUnit = 'days';
  assert.throws(() => storage.parseImport(JSON.stringify(bad)), /workUnit/);
  // v2 → v4
  const v2 = { app: 'RandomWorkoutTimer', version: 2, history: [], trainings: [{ id: 't1', name: 'A', color: '#22c55e', transitionSec: 5, exercises: [
    { id: 'e1', name: 'One', workValue: 5, workUnit: 'seconds', sets: 2, reps: 8, prepSec: 10,
      intervals: { before: { enabled: true, min: 1, max: 4 }, after: { enabled: true, min: 9, max: 15 }, between: { enabled: true, min: 1, max: 3 }, setRest: { enabled: true, min: 30, max: 60 } },
      workExtra: { enabled: true, min: 5, max: 8 }, voice: { announce: true, readDescription: true }, media: { videoUrl: 'https://youtu.be/abcdefghijk' } },
    { id: 'e2', name: 'Two', prepSec: 0, intervals: { between: { enabled: false, min: 9, max: 15 }, setRest: { enabled: false, min: 30, max: 60 } }, voice: { announce: false } },
  ] }] };
  const m3 = storage.parseImport(JSON.stringify(v2));
  const [e1, e2] = m3.trainings[0].exercises;
  assert.strictEqual(m3.trainings[0].transitionSec, undefined);
  assert.strictEqual(JSON.stringify(e1.workExtra), '{"enabled":true,"min":5,"max":8}');
  assert.strictEqual(JSON.stringify(e1.repRest), '{"enabled":true,"min":1,"max":3}');
  assert.strictEqual(e1.setRestSec, 30); assert.strictEqual(e1.prepSec, 10, 'first exercise: no pause added');
  assert.strictEqual(e1.intervals, undefined);
  assert.strictEqual(e1.voice, undefined, 'voice is global since v4');
  assert.strictEqual(e1.media.videoSource, 'url');
  assert.strictEqual(e2.setRestSec, 0); assert.strictEqual(e2.prepSec, 5, 'pause between exercises moved into prepSec');
  assert.strictEqual(e2.repRest.enabled, false);
  // v1 data (version 1 workouts) → v4 training
  const v1 = { app: 'RandomWorkoutTimer', version: 1, settings: { transitionSec: 5 }, history: [], workouts: [
    { id: 'w1', workoutName: 'JJ Training', exerciseName: 'Jumping Jack', description: 'Jump', workValue: 3, workUnit: 'seconds', rounds: 4, reps: 10,
      intervals: { before: { enabled: true, min: 9, max: 15 }, after: { enabled: false, min: 9, max: 15 }, between: { enabled: false, min: 9, max: 15 } },
      metronome: { enabled: false, bpm: 60 }, media: { audioUrl: 'https://x.com/a.mp3', videoUrl: '', audioDuringWorkout: true },
      voice: { enabled: true, voiceURI: 'v1', rate: 1.2, speakDescription: true } } ] };
  const m = storage.parseImport(JSON.stringify(v1));
  assert.strictEqual(m.version, 4);
  const ex = m.trainings[0].exercises[0];
  assert.strictEqual(ex.name, 'Jumping Jack'); assert.strictEqual(ex.sets, 4);
  assert.strictEqual(ex.media.audioSource, 'url');
  assert.strictEqual(m.settings.voice.uri, 'v1'); assert(ex.description.startsWith('JJ Training'));
  const v0 = storage.parseImport(JSON.stringify([{ workoutName: 'Old', exerciseName: 'Squat' }]));
  assert.strictEqual(v0.trainings[0].exercises[0].sets, 3);
});

test('first install uses the bundled plan; settings template defaults', () => {
  const d = storage.firstInstallData();
  assert.strictEqual(d.version, 4);
  assert.strictEqual(d.trainings.map((t) => t.name).join('|'), 'A nap|EXTRA – IDEGMOBILIZÁLÁS|B - nap|JOBB - Reggel - A.');
  assert.strictEqual(d.history.length, 0);
  d.trainings.forEach((t) => t.exercises.forEach((e) => assert(e.prepSec > 0, e.name + ': time to get ready')));
  assert.strictEqual(JSON.stringify(d.settings.template), '{"workExtra":false,"repRest":false}');
  d.trainings.forEach((t) => t.exercises.forEach((e) => assert.strictEqual(e.media.videoSource, 'none')));
});

test('PREPARE phase: fixed time, and hold until the voice finishes', () => {
  const w = base(); w.sets = 1; w.reps = 1; w.prepSec = 5;
  let speaking = true;
  const { eng, clock } = fakeEngine({ holdPhase: () => speaking });
  eng.load([w]); eng.start();
  assert.strictEqual(eng.phase.type, 'prepare');
  clock.advance(5000);
  assert.strictEqual(eng.phase.type, 'work', 'no voice wait → ends after 5 s');
  const voice = voiceOf({ readDescription: true }); w.description = 'Stand tall and jump.'; w.prepSec = 2;
  const e2 = fakeEngine({ holdPhase: () => speaking });
  e2.eng.load([w], { voice: () => voice }); e2.eng.start();
  e2.clock.advance(6000);
  assert.strictEqual(e2.eng.phase.type, 'prepare'); assert(e2.eng.holding);
  speaking = false; e2.clock.advance(100);
  assert.strictEqual(e2.eng.phase.type, 'work');
  assert.strictEqual(e2.eng.deadline, 6100 + 3000, 'work starts when the voice ends');
  w.prepSec = 0; const est = st.estimate(w, voice); assert(est.prep >= 3 && est.min === est.prep + 3);
  assert.strictEqual(JSON.stringify(im.remainingAfter([w], { type: 'prepare', entryIndex: 0 }, voice)), '{"min":3,"max":3}');
});

test('v3 → v4: global voice and metronome, unfinished training is kept', () => {
  const v3 = { app: 'RandomWorkoutTimer', version: 3, history: [], settings: { theme: 'dark', voice: { uri: 'x', rate: 1.9 }, template: { metronome: true, workExtra: true, repRest: false } },
    trainings: [{ id: 't1', name: 'A', color: '#22c55e', exercises: [{ id: 'e1', name: 'One', workValue: 5, workUnit: 'seconds', sets: 2, reps: 8, prepSec: 10, setRestSec: 20,
      metronome: { enabled: false, bpm: 90 }, voice: { nameFirstSet: false, nameEverySet: false, readDescription: false } }] }] };
  const m = storage.parseImport(JSON.stringify(v3));
  assert.strictEqual(m.version, 4);
  const e = m.trainings[0].exercises[0];
  assert.strictEqual(e.voice, undefined); assert.strictEqual(e.metronome, undefined);
  assert.strictEqual(e.prepSec, 10); assert.strictEqual(e.setRestSec, 20);
  const s = m.settings;
  assert.strictEqual(s.sound, true); assert.strictEqual(s.theme, 'dark');
  assert.strictEqual(JSON.stringify(s.metronome), '{"enabled":true,"bpm":60,"accent":4}');
  assert.strictEqual(JSON.stringify(s.voice), '{"uri":"x","rate":1.9,"nameFirstSet":true,"nameEverySet":true,"readDescription":true,"announceRest":true,"announceNext":true}');
  assert.strictEqual(JSON.stringify(s.template), '{"workExtra":true,"repRest":false}');
  assert.strictEqual(m.resume, null);
  m.resume = { trainingId: 't1', exerciseId: 'e1', done: { e0: 4 }, elapsedMs: 90000 };
  s.metronome.accent = 60; s.sound = false;
  const back = storage.validateData(JSON.parse(JSON.stringify(m)));
  assert.strictEqual(JSON.stringify(back.resume), JSON.stringify(m.resume));
  assert.strictEqual(storage.parseImport(storage.exportJSON(m)).resume, null, 'not part of an export');
  assert.strictEqual(back.settings.metronome.accent, 60); assert.strictEqual(back.settings.sound, false);
  back.resume = { trainingId: 5 };
  assert.strictEqual(storage.validateData(back).resume, null, 'broken resume is dropped');
});

test('backup reminder: after 30 days, "Later" = 7 days', () => {
  const day = storage.DAY_MS; const t0 = Date.parse('2026-01-01T00:00:00Z'); const iso = (n) => new Date(t0 + n * day).toISOString();
  const b = { countFrom: iso(0), snoozedUntil: '' };
  assert.strictEqual(storage.backupDue(b, t0 + 29.9 * day), false);
  assert.strictEqual(storage.backupDue(b, t0 + 30 * day), true);
  b.snoozedUntil = iso(37);
  assert.strictEqual(storage.backupDue(b, t0 + 36 * day), false); assert.strictEqual(storage.backupDue(b, t0 + 37 * day), true);
  assert.strictEqual(storage.backupDue({ countFrom: '', snoozedUntil: '' }, t0), false);
});

test('previous / next exercise', () => {
  const list = [1, 2, 3].map(() => { const w = base(); w.sets = 1; w.reps = 2; w.workValue = 2; w.prepSec = 5; return w; });
  let summary;
  const { eng, clock } = fakeEngine({ onFinish: (s) => (summary = s) });
  eng.load(list);
  assert.strictEqual(eng.jumpTo(1), true); assert.strictEqual(eng.status, 'ready', 'before START it only moves the start');
  eng.jumpTo(0); eng.start(); clock.advance(7500);
  assert.strictEqual(eng.completedReps.join(), '1,0,0');
  eng.jumpTo(1);
  assert.strictEqual(eng.phase.type + eng.phase.entryIndex, 'prepare1'); assert.strictEqual(eng.phaseRemainingMs(), 5000);
  assert.strictEqual(eng.completedReps.join(), '1,0,0', 'skipped repetitions do not count');
  clock.advance(8000); assert.strictEqual(eng.completedReps.join(), '1,1,0');
  eng.jumpTo(1); assert.strictEqual(eng.completedReps.join(), '1,0,0', 'starts again from zero');
  eng.pause(); eng.jumpTo(2);
  assert.strictEqual(eng.status, 'paused'); assert.strictEqual(eng.phaseRemainingMs(), 5000);
  clock.advance(20000); assert.strictEqual(eng.phase.type + eng.phase.entryIndex, 'prepare2');
  assert.strictEqual(eng.jumpTo(3), false); assert.strictEqual(eng.jumpTo(-1), false);
  eng.resume(); clock.advance(9000);
  assert.strictEqual(summary.status, 'completed'); assert.strictEqual(summary.completedReps, 3); assert.strictEqual(summary.completedExercises, 1);
});

test('continue an unfinished training', () => {
  const list = [1, 2, 3].map(() => { const w = base(); w.sets = 1; w.reps = 2; w.workValue = 2; w.prepSec = 5; return w; });
  let summary;
  const { eng, clock } = fakeEngine({ onFinish: (s) => (summary = s) });
  eng.load(list, { startIndex: 1, completedReps: [2, 0, 0], elapsedMs: 9000 }); eng.start();
  assert.strictEqual(eng.phase.entryIndex, 1);
  clock.advance(18000);
  assert.strictEqual(summary.completedReps, 6); assert.strictEqual(summary.completedExercises, 3);
  assert.strictEqual(Math.round(summary.elapsedSec), 27);
});

test('work never starts before the voice has finished', () => {
  const w = base(); w.sets = 2; w.reps = 1; w.workValue = 2; // no preparation, no set rest
  const log = []; let speaking = false; let clock;
  const all = voiceOf({ nameFirstSet: true, nameEverySet: true, announceRest: true, announceNext: true });
  const run = (list, voice) => {
    log.length = 0;
    const f = fakeEngine({ holdPhase: () => speaking, onPhase: (e) => { assert(!e.stale); const p = e.phase; log.push(p.type + p.set + (p.say ? ':' + Object.keys(p.say).filter((k) => p.say[k]) : '')); speaking = !!p.waitForVoice; } });
    f.eng.load(list, { voice: () => voice }); f.eng.start(); clock = f.clock;
    return f.eng;
  };
  let eng = run([w], all);
  clock.advance(4000); assert.strictEqual(log.join(' '), 'prepare0:name', 'waits although the preparation time is 0');
  speaking = false; clock.advance(2200);
  assert.strictEqual(log.join(' '), 'prepare0:name work1 speak2:name', 'no set rest: the name is read first');
  clock.advance(3000); assert.strictEqual(log.length, 3); assert(eng.holding);
  speaking = false; clock.advance(100); assert.strictEqual(log[3], 'work2');
  assert.strictEqual(Math.round(eng.phaseRemainingMs()), 2000, 'the full work time is left');
  // with a set rest and a second exercise
  const a = base(); a.sets = 2; a.reps = 1; a.workValue = 2; a.setRestSec = 3;
  const b = base(); b.sets = 1; b.reps = 1; b.workValue = 2; b.prepSec = 4;
  eng = run([a, b], all);
  for (let i = 0; i < 200; i++) { speaking = false; clock.advance(100); }
  assert.strictEqual(log.join(' '), 'prepare0:name work1 setRest1:rest,name work2 prepare0:next work1');
  // silent training: nothing to wait for
  run([w], null); clock.advance(5000);
  assert.strictEqual(log.join(' '), 'work1 work2');
});

console.log(passed + ' tests passed');
