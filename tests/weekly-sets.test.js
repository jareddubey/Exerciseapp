import { test } from 'node:test';
import assert from 'node:assert/strict';
import { programList, LIFT_DAYS, allProgramExercises, withProgramList } from '../app/js/logic.js';
import { weeklySets, musclesOf, muscleGroupLabels, MUSCLE_GROUPS, MUSCLE_LABELS, addDays } from '../app/js/plan.js';
import { SEED_PROGRAM as CURRENT } from '../app/js/seed.js';
import { muscleTagsUpdate } from '../app/js/updates.js';
import { PAIRED_PROGRAM } from '../app/js/programs/paired-2026-10.js';
import { STRAIGHT_PROGRAM } from '../app/js/programs/straight-sets-2026-11.js';
import { SEED_PROGRAM as PHASE1 } from '../app/js/programs/phase1-2026-11.js';

const MON = new Date(2026, 11, 28).getTime(); // Mon Dec 28 2026, local midnight
const at = (day, hour = 18) => addDays(MON, day) + hour * 3600e3;
const listsOf = (program, loc = 'gym') => Object.fromEntries(LIFT_DAYS.map((d) => [d, programList(program, d, loc)]));
const lookupIn = (program) => (id) => allProgramExercises(program).find((x) => x.id === id);
const counts = (r, key) => Object.fromEntries(r.rows.map((x) => [x.key, x[key]]));
let n = 0;
function sess(day, start, entries, extra = {}) {
  return {
    id: `w${++n}`, day, startedAt: start, finishedAt: start + 3600e3, unit: 'lb', location: 'gym',
    entries: entries.map(([target, reps]) => ({ exerciseId: target.id, name: target.name, target, note: '',
      sets: reps.map((r) => ({ weight: 20, reps: r, done: r != null })) })),
    ...extra,
  };
}

test('weeklySets: planned sets per major group from the current gym program', () => {
  const r = weeklySets({ lists: listsOf(CURRENT), now: at(0, 9) });
  assert.deepEqual(counts(r, 'planned'), {
    quads: 6, hamstrings: 3, glutes: 6, calves: 6, back: 18, chest: 9, shoulders: 15, biceps: 6, triceps: 18, core: 3,
  });
  assert.ok(!r.rows.some((x) => x.key === 'adductors'), 'minor group hidden when empty');
  assert.deepEqual(r.untagged, []);
  assert.equal(r.from, MON);
  // Home has the same structure: goblet squat for leg press, bands for cables.
  assert.deepEqual(counts(weeklySets({ lists: listsOf(CURRENT, 'home'), now: at(0) }), 'planned'), counts(r, 'planned'));
  // A deload week: one set less per exercise.
  assert.equal(counts(weeklySets({ lists: listsOf(CURRENT), now: at(0), deload: true }), 'planned').quads, 4);
});

test('weeklySets: follows program edits (removing curls, adding a press, retagging)', () => {
  let p = withProgramList(CURRENT, 'fri', 'gym', programList(CURRENT, 'fri', 'gym').filter((ex) => ex.id !== 'standing_bicep_curl'));
  const press = { id: 'chest_press', name: 'Chest press machine', sets: 3, repMin: 8, repMax: 10, muscles: ['chest', 'triceps'] };
  p = withProgramList(p, 'wed', 'gym', [...programList(p, 'wed', 'gym'), press]);
  const r = counts(weeklySets({ lists: listsOf(p), now: at(0) }), 'planned');
  assert.equal(r.biceps, 3, 'curls only Monday now');
  assert.equal(r.chest, 12);
  assert.equal(r.triceps, 21, 'press counts for chest and triceps');
});

test('weeklySets: done = performed sets this week; untagged exercises are listed, not dropped', () => {
  const lists = listsOf(CURRENT);
  const def = (id) => programList(CURRENT, 'mon', 'gym').find((x) => x.id === id) || programList(CURRENT, 'wed', 'gym').find((x) => x.id === id);
  const row = def('single_arm_db_row');
  const curl = def('standing_bicep_curl');
  const rowEr = def('cable_row_er');
  const custom = { id: 'farmer_walk', name: 'Farmer walk', sets: 2 };
  const sessions = [
    sess('mon', at(0), [[row, [12, 11, 10]], [curl, [10, 10, null]], [rowEr, [12, 12, 12]], [custom, [30, 30]]]),
    sess('wed', at(2), [[row, [12, 12]]], { finishedAt: null }), // still in progress
    sess('fri', at(-3), [[row, [12, 12, 12]]]), // last week
  ];
  const r = weeklySets({ lists, sessions, lookup: lookupIn(CURRENT), now: at(2, 20) });
  const done = counts(r, 'done');
  assert.equal(done.back, 3);
  assert.equal(done.biceps, 2, 'only performed sets count');
  assert.equal(done.shoulders, 3);
  assert.deepEqual(r.untagged, ['Farmer walk']);
  // Tagging it in the program recounts the past sets.
  const tagged = (id) => (id === 'farmer_walk' ? { ...custom, muscles: ['core'] } : lookupIn(CURRENT)(id));
  const r2 = weeklySets({ lists, sessions, lookup: tagged, now: at(2, 20) });
  assert.equal(counts(r2, 'done').core, 2);
  assert.deepEqual(r2.untagged, []);
  // Next Monday starts a new week.
  assert.equal(counts(weeklySets({ lists, sessions, lookup: lookupIn(CURRENT), now: at(7, 9) }), 'done').back, 0);
});

test('weeklySets: an exercise counts once per group; every muscle tag belongs to a group', () => {
  const drill = { id: 'drill', name: 'Drill', sets: 2, muscles: ['side_delt', 'post_cuff'] };
  const r = weeklySets({ lists: { mon: [drill] }, now: at(0) });
  assert.equal(counts(r, 'planned').shoulders, 2);
  const grouped = MUSCLE_GROUPS.flatMap(([, , tags]) => tags);
  for (const tag of Object.keys(MUSCLE_LABELS)) assert.ok(grouped.includes(tag), tag);
  for (const ex of allProgramExercises(CURRENT)) assert.ok(ex.muscles?.length, `${ex.id} is tagged`);
});

test('musclesOf: names give the same muscles as the tags, and cover the older programs', () => {
  for (const ex of [...allProgramExercises(CURRENT), ...allProgramExercises(PHASE1)]) {
    if (ex.id === 'split_squat') continue; // Phase 1 is frozen with quads only
    assert.deepEqual(musclesOf({ name: ex.name }).sort(), [...ex.muscles].sort(), ex.name);
  }
  for (const ex of [...allProgramExercises(PAIRED_PROGRAM), ...allProgramExercises(STRAIGHT_PROGRAM)]) {
    if (!/stretch/i.test(ex.name)) assert.ok(musclesOf(ex).length, ex.name);
  }
  assert.deepEqual(musclesOf({ name: 'Chest-supported row' }), ['back']);
  assert.deepEqual(musclesOf({ name: 'Leg press calf raise' }), ['calves']);
  assert.deepEqual(musclesOf({ name: 'Bulgarian split squat' }), ['quads', 'glutes']);
  assert.deepEqual(musclesOf({ name: 'Row', muscles: ['biceps'] }), ['biceps'], 'own tags win');
  assert.deepEqual(musclesOf({ name: 'Row', muscles: [] }), [], 'cleared on purpose stays cleared');
  assert.deepEqual(musclesOf({ name: 'Mystery drill' }), []);
});

test('muscleTagsUpdate: split squat gains glutes, blank tags are filled, custom tags kept', () => {
  const old = structuredClone(CURRENT);
  old.mon.find((x) => x.id === 'split_squat').muscles = ['quads'];
  old.home.mon.find((x) => x.id === 'split_squat').muscles = ['quads'];
  const i = old.mon.findIndex((x) => x.id === 'single_arm_db_row');
  old.mon[i] = { ...old.mon[i], id: 'cs_row', name: 'Chest-supported row', muscles: [] }; // swapped in with blank boxes
  old.fri.find((x) => x.id === 'standing_bicep_curl').muscles = ['biceps', 'core'];
  const before = structuredClone(old);
  const { program, changes } = muscleTagsUpdate(old);
  assert.deepEqual(old, before, 'input untouched');
  assert.deepEqual(changes, ['Split squats now count toward glutes as well as quads. Muscle groups filled in for Chest-supported row']);
  assert.deepEqual(program.mon[i].muscles, ['back']);
  for (const l of [program.mon, program.home.mon]) assert.deepEqual(l.find((x) => x.id === 'split_squat').muscles, ['quads', 'glutes']);
  assert.deepEqual(program.fri.find((x) => x.id === 'standing_bicep_curl').muscles, ['biceps', 'core']);
  const strip = (p) => allProgramExercises(p).map(({ muscles, ...x }) => x);
  assert.deepEqual(strip(program), strip(old), 'nothing but tags changes');
  assert.deepEqual(muscleTagsUpdate(program), { program, changes: [] });
  assert.deepEqual(muscleTagsUpdate(CURRENT).changes, [], 'the seed already has them');
});

test('weeklySets: each group lists the exercises it counts, adding up to its totals', () => {
  const mon = programList(CURRENT, 'mon', 'gym');
  const squat = mon.find((x) => x.id === 'split_squat');
  const hack = { id: 'hack_squat', name: 'Hack squat', sets: 3 }; // logged, not in the program, no tags
  const { rows } = weeklySets({ lists: listsOf(CURRENT), sessions: [sess('mon', at(0), [[squat, [10, 10, null]], [hack, [8]]])], lookup: lookupIn(CURRENT), now: at(1) });
  const row = (k) => rows.find((x) => x.key === k);
  assert.deepEqual(row('quads').exercises.map((x) => [x.name, x.done, x.planned]), [['Split squat', 2, 3], ['Leg press', 0, 3], ['Hack squat', 1, 0]]);
  assert.deepEqual(row('glutes').exercises.map((x) => x.id), ['split_squat', 'kickstand_rdl']);
  assert.deepEqual(row('chest').exercises, [{ id: 'landmine_press', name: 'Landmine press', planned: 9, done: 0 }]);
  assert.deepEqual(weeklySets({ lists: {}, now: at(1) }).rows.find((x) => x.key === 'chest').exercises, []);
  for (const r of rows) for (const k of ['planned', 'done']) assert.equal(r.exercises.reduce((n, x) => n + x[k], 0), r[k], `${r.key} ${k}`);
  assert.deepEqual(muscleGroupLabels(squat), ['Quads', 'Glutes']);
  assert.deepEqual(muscleGroupLabels({ name: 'Bottoms-up KB carry' }), ['Shoulders']);
  assert.deepEqual(muscleGroupLabels({ name: 'Mystery drill' }), []);
});
