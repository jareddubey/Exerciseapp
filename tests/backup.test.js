import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExport, parseImport, planImport, toCSV, programsEqual, mergeSavedPrograms, mergeDaily } from '../app/js/backup.js';
import { SEED_PROGRAM, DEFAULT_SETTINGS } from '../app/js/seed.js';

const session = (id, extra = {}) => ({
  id, day: 'A', startedAt: new Date(2026, 0, 5, 18).getTime(), finishedAt: new Date(2026, 0, 5, 19).getTime(),
  deload: false, unit: 'lb',
  entries: [{ exerciseId: 'leg_press', name: 'Leg press', note: 'seat 4, "high"', sets: [
    { weight: 100, reps: 12, done: true }, { weight: 100, reps: 11, done: true }, { weight: 100, reps: null, done: false },
  ] }],
  ...extra,
});

test('export → parse round-trips', () => {
  const data = buildExport({ program: SEED_PROGRAM, settings: DEFAULT_SETTINGS, sessions: [session('a')] });
  const back = parseImport(JSON.stringify(data));
  assert.deepEqual(back.sessions, [session('a')]);
  assert.ok(programsEqual(back.program, SEED_PROGRAM));
});

test('parseImport rejects junk', () => {
  assert.throws(() => parseImport('nope'), /JSON/);
  assert.throws(() => parseImport('{"format":"other"}'), /not a Gym Tracker/);
  assert.throws(() => parseImport(JSON.stringify({ format: 'ab-gym-tracker', sessions: [{ id: 1 }] })), /malformed/);
});

test('planImport merges by id and flags conflicts', () => {
  const mine = [session('a'), session('b')];
  const incoming = [session('a'), session('b', { day: 'B' }), session('c')];
  const plan = planImport(mine, incoming);
  assert.deepEqual(plan.added.map((s) => s.id), ['c']);
  assert.deepEqual(plan.conflicts.map((s) => s.id), ['b']);
  assert.equal(plan.identical, 1);
});

test('planImport ignores key order', () => {
  const s = session('a');
  const reordered = Object.fromEntries(Object.entries(s).reverse());
  assert.equal(planImport([s], [reordered]).identical, 1);
});

test('CSV: one row per performed set, escaped note', () => {
  const csv = toCSV([session('a'), { ...session('z'), finishedAt: null }]);
  const lines = csv.trim().split('\r\n');
  assert.equal(lines[0], 'date,session,exercise,set,weight,reps,note,unit,deload,location,bar height');
  assert.equal(lines.length, 3);
  assert.equal(lines[1], '2026-01-05,A,Leg press,1,100,12,"seat 4, ""high""",lb,0,gym,');
});

test('daily log: exported, validated, merged by date (mine wins, gaps filled)', () => {
  const daily = { '2026-12-01': { min: true, shoulder: 2 } };
  const back = parseImport(JSON.stringify(buildExport({ program: SEED_PROGRAM, settings: DEFAULT_SETTINGS, sessions: [], daily })));
  assert.deepEqual(back.daily, daily);
  const bad = { ...buildExport({ program: SEED_PROGRAM, settings: {}, sessions: [] }), daily: [1] };
  assert.throws(() => parseImport(JSON.stringify(bad)), /daily log is malformed/);
  const mine = { '2026-12-01': { min: true, shoulder: 2 } };
  const theirs = { '2026-12-01': { shoulder: 5, bike: 30 }, '2026-12-02': { walk: true }, junk: { x: 1 } };
  const r = mergeDaily(mine, theirs);
  assert.deepEqual(r.daily, { '2026-12-01': { min: true, shoulder: 2, bike: 30 }, '2026-12-02': { walk: true } });
  assert.equal(r.added, 2);
  assert.equal(mergeDaily(r.daily, theirs).added, 0, 'idempotent');
  assert.deepEqual(mine, { '2026-12-01': { min: true, shoulder: 2 } }, 'not mutated');
});

// ---------- older backups ----------

test('v4 export: day sessions and programs validate, no cut, a daily log', () => {
  const data = buildExport({ program: SEED_PROGRAM, settings: DEFAULT_SETTINGS, sessions: [session('m', { day: 'armor', location: 'home' })] });
  assert.equal(data.version, 4);
  assert.equal('cut' in data, false);
  assert.deepEqual(data.daily, {});
  const back = parseImport(JSON.stringify(data));
  assert.equal(back.sessions[0].day, 'armor');
  assert.equal(back.program.home.armor.length, SEED_PROGRAM.home.armor.length);
  const bad = buildExport({ program: { ...SEED_PROGRAM, home: { ...SEED_PROGRAM.home, fri: 'nope' } }, settings: {}, sessions: [] });
  assert.throws(() => parseImport(JSON.stringify(bad)), /program is malformed/);
  assert.throws(() => parseImport(JSON.stringify({ ...data, sessions: [session('x', { day: 'sat' })] })), /malformed/);
});

test('v2 backups (A/B program, cut data) still parse', () => {
  const ab = { A: [{ id: 'leg_press', name: 'Leg press' }], B: [], home: { A: [], B: [] }, unit: 'lb' };
  const v2 = { format: 'ab-gym-tracker', version: 2, program: ab, settings: DEFAULT_SETTINGS, sessions: [session('a')], cut: { weighins: {} } };
  const back = parseImport(JSON.stringify(v2));
  assert.equal(back.sessions.length, 1);
  assert.equal(back.program.A.length, 1);
  assert.ok(!programsEqual(back.program, SEED_PROGRAM));
});

test('saved programs from a backup merge by id; malformed or A/B ones are skipped', () => {
  const mine = [{ id: 'a', name: 'A', savedAt: 5, program: SEED_PROGRAM }];
  const theirs = [
    { id: 'a', name: 'A (theirs)', savedAt: 9, program: SEED_PROGRAM },
    { id: 'b', name: 'B', savedAt: 7, program: SEED_PROGRAM },
    { id: 'c', name: 'no program', savedAt: 8 },
    { id: 'd', name: 'A/B', savedAt: 8, program: { A: [], B: [] } },
    { id: 'e', name: 'bad day', savedAt: 8, program: { ...SEED_PROGRAM, wed: [{ id: 1 }] } },
    null,
  ];
  assert.deepEqual(mergeSavedPrograms(mine, theirs).map((x) => [x.id, x.name]), [['b', 'B'], ['a', 'A']]);
  assert.deepEqual(mergeSavedPrograms(undefined, undefined), []);
  assert.equal(mergeSavedPrograms(mine, 'nope').length, 1);
  // they travel in the settings of a backup
  const back = parseImport(JSON.stringify(buildExport({ program: SEED_PROGRAM, settings: { ...DEFAULT_SETTINGS, savedPrograms: theirs.slice(1, 2) }, sessions: [] })));
  assert.deepEqual(mergeSavedPrograms([], back.settings.savedPrograms).map((x) => x.id), ['b']);
});
