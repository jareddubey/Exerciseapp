import { test } from 'node:test';
import assert from 'node:assert/strict';
import { programList, LIFT_DAYS, allProgramExercises, withProgramList } from '../app/js/logic.js';
import { weeklySets, musclesOf, tagsOf, withTags, countsToward, MUSCLE_GROUPS, MUSCLE_LABELS, addDays } from '../app/js/plan.js';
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
    quads: 6, hamstrings: 3, glutes: 7.5, calves: 6, back: 13.5, chest: 4.5, front_delt: 9, side_delt: 0, rear_delt: 9,
    biceps: 10.5, triceps: 13.5, core: 0,
  });
  assert.ok(!r.rows.some((x) => x.key === 'adductors'), 'minor group hidden when empty');
  assert.deepEqual(r.untagged, []);
  assert.equal(r.from, MON);
  // Rehab and stability work is listed on its own, in plain sets.
  assert.deepEqual(r.rehab.exercises.map((x) => [x.id, x.planned]), [['cable_row_er', 9], ['dead_hang', 9], ['bottoms_up_kb_carry', 6], ['suitcase_carry', 3]]);
  assert.equal(r.rehab.planned, 27);
  // Home: the floor press is mainly chest, the landmine press mainly front delt.
  assert.deepEqual(counts(weeklySets({ lists: listsOf(CURRENT, 'home'), now: at(0) }), 'planned'), { ...counts(r, 'planned'), chest: 9, front_delt: 4.5 });
  // A deload week: one set less per exercise.
  assert.equal(counts(weeklySets({ lists: listsOf(CURRENT), now: at(0), deload: true }), 'planned').quads, 4);
});

test('weeklySets: follows program edits (removing curls, adding a press, retagging)', () => {
  let p = withProgramList(CURRENT, 'fri', 'gym', programList(CURRENT, 'fri', 'gym').filter((ex) => ex.id !== 'standing_bicep_curl'));
  const press = { id: 'chest_press', name: 'Chest press machine', sets: 3, repMin: 8, repMax: 10, muscles: ['chest', 'triceps'] };
  p = withProgramList(p, 'wed', 'gym', [...programList(p, 'wed', 'gym'), press]);
  const r = counts(weeklySets({ lists: listsOf(p), now: at(0) }), 'planned');
  assert.equal(r.biceps, 7.5, 'curls only Monday now, plus the rows');
  assert.equal(r.chest, 7.5);
  assert.equal(r.triceps, 15, 'triceps are a helper in a chest press');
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
  assert.equal(done.back, 4.5, 'row 3 + row to ER at half');
  assert.equal(done.biceps, 3.5, 'only performed sets count: 2 curls + 3 rows at half');
  assert.equal(r.rehab.done, 3);
  assert.deepEqual(r.untagged, ['Farmer walk']);
  // Tagging it in the program recounts the past sets.
  const tagged = (id) => (id === 'farmer_walk' ? { ...custom, muscles: ['core'] } : lookupIn(CURRENT)(id));
  const r2 = weeklySets({ lists, sessions, lookup: tagged, now: at(2, 20) });
  assert.equal(counts(r2, 'done').core, 2);
  assert.deepEqual(r2.untagged, []);
  // Next Monday starts a new week.
  assert.equal(counts(weeklySets({ lists, sessions, lookup: lookupIn(CURRENT), now: at(7, 9) }), 'done').back, 0);
});

test('every muscle tag has a group or is rehab; the seed writes out all its tags', () => {
  const keys = MUSCLE_GROUPS.map(([k]) => k);
  for (const tag of Object.keys(MUSCLE_LABELS)) assert.ok(keys.includes(tag) || ['post_cuff', 'serratus'].includes(tag), tag);
  for (const ex of allProgramExercises(CURRENT)) {
    assert.ok(ex.muscles.length && Array.isArray(ex.helpers), ex.id);
    for (const m of [...ex.muscles, ...ex.helpers]) assert.ok(m in MUSCLE_LABELS, `${ex.id}: ${m}`);
    assert.ok(!ex.helpers.some((m) => ex.muscles.includes(m)), ex.id);
  }
});

test('tagsOf: programs stored with the old tags count the same as the new seed', () => {
  const OLD = { landmine_press: ['chest', 'triceps'] }; // the only main muscle that moved
  const old = structuredClone(CURRENT);
  for (const d of LIFT_DAYS) for (const list of [old[d], old.home[d]]) for (const ex of list) {
    delete ex.helpers; delete ex.stability;
    ex.muscles = OLD[ex.id] || ex.muscles;
  }
  for (const loc of ['gym', 'home']) {
    assert.deepEqual(weeklySets({ lists: listsOf(old, loc), now: at(0) }), weeklySets({ lists: listsOf(CURRENT, loc), now: at(0) }), loc);
  }
  for (const ex of allProgramExercises(PHASE1)) {
    const t = tagsOf({ name: ex.name });
    for (const m of ex.muscles) assert.ok([...t.muscles, ...t.helpers].includes(m), `${ex.name}: ${m}`);
  }
  for (const ex of [...allProgramExercises(PAIRED_PROGRAM), ...allProgramExercises(STRAIGHT_PROGRAM)]) {
    if (!/stretch/i.test(ex.name)) assert.ok(musclesOf(ex).length, ex.name);
  }
});

test('tagsOf: own tags win; custom and cleared choices are kept; renamed exercises go by id', () => {
  const own = { name: 'Row', muscles: ['back'], helpers: [], stability: false };
  assert.deepEqual(tagsOf(own), { muscles: ['back'], helpers: [], stability: false }, 'no helpers is a choice');
  assert.deepEqual(tagsOf({ name: 'DB curl', muscles: ['biceps', 'core'] }).muscles, ['biceps', 'core']);
  assert.deepEqual(tagsOf({ name: 'Bent row', muscles: ['back', 'core'] }), { muscles: ['back', 'core'], helpers: ['biceps', 'rear_delt'], stability: false });
  assert.deepEqual(tagsOf({ name: 'Row', muscles: [] }).muscles, []);
  assert.deepEqual(tagsOf({ id: 'dead_hang', name: 'Bar time', muscles: ['back'] }).stability, true);
  assert.deepEqual(tagsOf({ name: 'Leg press calf raise' }).muscles, ['calves']);
  assert.deepEqual(tagsOf({ name: 'Reverse pec deck' }).muscles, ['rear_delt']);
  assert.deepEqual(tagsOf({ name: 'Mystery drill' }), { muscles: [], helpers: [], stability: false });
  const src = { id: 'x', name: 'Dead hang', muscles: ['back'] };
  assert.deepEqual(withTags(src), { ...src, helpers: [], stability: true });
  assert.ok(!('stability' in withTags(withTags(src), { muscles: ['back'], helpers: [], stability: false })), 'can be turned off');
});

test('countsToward: main muscles first, helpers marked ½, rehab named', () => {
  const of = (id) => countsToward(allProgramExercises(CURRENT).find((x) => x.id === id));
  assert.deepEqual(of('split_squat'), ['Quads', 'Glutes']);
  assert.deepEqual(of('landmine_press'), ['Front delts', 'Chest ½', 'Triceps ½']);
  assert.deepEqual(of('cable_row_er'), ['Rehab & stability', 'Back ½', 'Rear delts ½']);
  assert.deepEqual(of('dead_hang'), ['Rehab & stability']);
  assert.deepEqual(countsToward({ name: 'Mystery drill' }), []);
});

test('weeklySets: a replaced exercise logged with blank tags still counts by name', () => {
  const row = { id: 'cs_row', name: 'Chest-supported row', sets: 3, muscles: [] };
  const r = weeklySets({ lists: listsOf(CURRENT), sessions: [sess('wed', at(2), [[row, [10, 10, 10]]])], lookup: lookupIn(CURRENT), now: at(3) });
  assert.deepEqual([counts(r, 'done').back, counts(r, 'done').biceps, r.untagged.length], [3, 1.5, 0]);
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
  assert.deepEqual(row('glutes').exercises.map((x) => [x.id, x.credit, x.planned]), [['split_squat', 1, 3], ['kickstand_rdl', 1, 3], ['leg_press', 0.5, 1.5], ['hack_squat', 0.5, 0]]);
  assert.deepEqual(row('chest').exercises, [{ id: 'landmine_press', name: 'Landmine press', credit: 0.5, planned: 4.5, done: 0 }]);
  assert.deepEqual(weeklySets({ lists: {}, now: at(1) }).rows.find((x) => x.key === 'chest').exercises, []);
  for (const r of rows) for (const k of ['planned', 'done']) assert.equal(r.exercises.reduce((n, x) => n + x[k], 0), r[k], `${r.key} ${k}`);
});
