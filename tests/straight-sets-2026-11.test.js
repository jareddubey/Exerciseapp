import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  programList, allProgramExercises, SLOTS, SLOT_KEYS, DAYS, LIFT_DAYS, noIncrement, isDayProgram, nextUp, newSession,
  addSavedProgram, programFromSaved, notesFor,
} from '../app/js/logic.js';
import { programsEqual } from '../app/js/backup.js';
import { straightSetsUpdate, fullBodyUpdate, lowerBodyAbsUpdate, PROGRAM_UPDATES } from '../app/js/updates.js';
import { STRAIGHT_PROGRAM as SEED_PROGRAM, STRAIGHT_HOME as HOME_PROGRAM, STRAIGHT_NOTES as DAY_NOTES } from '../app/js/programs/straight-sets-2026-11.js';
import { PAIRED_PROGRAM, PAIRED_NOTES } from '../app/js/programs/paired-2026-10.js';

const find = (day, id, loc = 'gym') => programList(SEED_PROGRAM, day, loc).find((x) => x.id === id);
const ids = (day, loc = 'gym') => programList(SEED_PROGRAM, day, loc).map((x) => x.id);
const identity = (ex) => Object.fromEntries(Object.entries(ex).filter(([k]) => !SLOT_KEYS.includes(k)));
const PRIMERS = ['sleeper_stretch', 'side_lying_cuff_supersets', 'copenhagen_plank', 'dowel_kickstand_hinge'];

// ---------- seed ----------
test('seed: every day is well formed, in straight sets', () => {
  assert.ok(isDayProgram(SEED_PROGRAM) && isDayProgram(SEED_PROGRAM.home));
  for (const [loc, day] of SLOTS) {
    const list = programList(SEED_PROGRAM, day, loc);
    assert.ok(list.length >= 6, `${loc} ${day}`);
    assert.equal(new Set(list.map((x) => x.id)).size, list.length, `${loc} ${day} ids unique`);
    for (const ex of list) {
      assert.ok(ex.id && ex.name && ex.sets >= 1 && ex.repMin <= ex.repMax && ex.restSec > 0, ex.id);
      assert.equal('group' in ex, false, `${loc} ${day} ${ex.id}: no pairs`);
      if (noIncrement(ex)) assert.equal(ex.increment, 0, ex.id);
    }
  }
});

test('seed: a shared id is the same exercise everywhere; only the prescription differs', () => {
  const byId = new Map();
  for (const ex of allProgramExercises(SEED_PROGRAM)) {
    if (byId.has(ex.id)) assert.deepEqual(identity(ex), identity(byId.get(ex.id)), `shared ${ex.id} differs`);
    byId.set(ex.id, ex);
  }
  // Monday's leg press is the heavier one
  assert.ok(find('mon', 'leg_press').repMin < find('fri', 'leg_press').repMin);
});

// The lower-body + abs days have no primers.
const ABS_DAY = (loc, day) => (loc === 'gym' ? day === 'mon' || day === 'fri' : day === 'wed');

test('seed: shoulder then hip primers open the other lifting days; Copenhagens before the legs, not on Armor', () => {
  for (const [loc, day] of SLOTS) {
    const list = programList(SEED_PROGRAM, day, loc);
    if (ABS_DAY(loc, day)) {
      for (const id of PRIMERS) assert.ok(!list.some((x) => x.id === id), `${loc} ${day}: no ${id}`);
      continue;
    }
    assert.ok(list.some((x) => x.id === 'dowel_kickstand_hinge'), `${loc} ${day}: hinge practice`);
    if (day === 'armor') {
      assert.ok(!list.some((x) => x.id === 'copenhagen_plank'), `${loc} armor`);
      const cuff = list.find((x) => x.id === 'side_lying_cuff_supersets');
      assert.deepEqual([cuff.sets, cuff.repMin, cuff.repMax], [3, 8, 15], `${loc} armor: the hard dose`);
      assert.equal(list.at(-1).id, 'cross_body_stretch');
      continue;
    }
    assert.deepEqual(list.slice(0, 4).map((x) => x.id), PRIMERS, `${loc} ${day}`);
    const [sleeper, cuff, cph] = list;
    assert.deepEqual([sleeper.sets, sleeper.repMax], [3, 30], `${loc} ${day} sleeper`);
    assert.deepEqual([cuff.sets, cuff.repMin, cuff.repMax], [2, 8, 10], `${loc} ${day}: an easy primer`);
    assert.equal(cph.sets, 3, `${loc} ${day}: right, right, left`);
  }
  assert.match(find('wed', 'copenhagen_plank').cue, /Sets 1–2 right/);
  for (const id of ['kickstand_rdl', 'split_squat', 'dowel_kickstand_hinge']) {
    assert.match(allProgramExercises(SEED_PROGRAM).find((x) => x.id === id).cue, /^Right (side|leg)/, id);
  }
  const noRowEr = (list) => list.filter((x) => !x.id.endsWith('row_er'));
  assert.deepEqual(noRowEr(SEED_PROGRAM.armor), noRowEr(HOME_PROGRAM.armor), 'Armor is the same at home but for the row to ER');
});

test('seed: the lifting days as planned', () => {
  // lower body + abs
  assert.deepEqual(ids('mon'), ['leg_press', 'leg_ext', 'leg_curl', 'single_leg_calf_raise', 'reverse_crunch', 'dead_bug', 'bent_knee_hollow_hold']);
  assert.deepEqual(ids('fri'), ['leg_press', 'leg_ext', 'leg_curl', 'controlled_crunch', 'partial_sit_up', 'bent_knee_hollow_hold']);
  assert.deepEqual(ids('wed', 'home'), ['bulgarian_split_squat', 'glut_bridge', 'step_back_lunge', 'pilates_half_roll_back', 'assisted_pilates_roll_up', 'dead_bug']);
  // unchanged
  assert.deepEqual(ids('mon', 'home').slice(4), ['goblet_squat', 'db_bench_press', 'db_chest_supported_row', 'band_leg_curl', 'db_lateral_raise', 'standing_bicep_curl', 'single_leg_calf_raise']);
  assert.deepEqual(ids('wed').slice(4), ['kickstand_rdl', 'leg_press', 'lat_pull_down', 'push_up', 'pallof', 'hammer_curl']);
  assert.deepEqual(ids('fri', 'home').slice(4), ['split_squat', 'db_bench_press', 'db_chest_supported_row', 'band_leg_extension', 'band_leg_curl', 'db_lateral_raise', 'standing_bicep_curl', 'single_leg_calf_raise']);
  const rx = (day, id, loc = 'gym') => { const x = find(day, id, loc); return [x.sets, x.repMin, x.repMax]; };
  assert.deepEqual(rx('mon', 'leg_press'), [3, 10, 12]);
  assert.deepEqual(rx('mon', 'single_leg_calf_raise'), [3, 15, 15]);
  assert.deepEqual(rx('mon', 'dead_bug'), [2, 10, 10]);
  assert.deepEqual(rx('wed', 'bulgarian_split_squat', 'home'), [3, 8, 10]);
  assert.deepEqual(rx('wed', 'assisted_pilates_roll_up', 'home'), [3, 5, 5]);
  assert.deepEqual(rx('fri', 'leg_ext'), [2, 12, 12]);
  assert.deepEqual(rx('fri', 'partial_sit_up'), [3, 6, 8]);
  for (const day of ['mon', 'fri']) {
    const hold = find(day, 'bent_knee_hollow_hold');
    assert.deepEqual([hold.sets, hold.repMax, hold.measure], [2, 20, 'time'], day);
  }
  for (const [day, id] of [['mon', 'dead_bug'], ['wed', 'bulgarian_split_squat'], ['wed', 'step_back_lunge']]) {
    assert.ok(programList(SEED_PROGRAM, day, day === 'mon' ? 'gym' : 'home').find((x) => x.id === id).perSide, id);
  }
  const out = ['tri_pushdown', 'cable_tri_ext', 'band_pushdown', 'suitcase_carry', 'body_saw', 'reverse_pec_deck',
    'band_pull_apart', 'landmine_press', 'single_arm_pulldown', 'preacher_machine', 'concentration_curl', 'leg_press_calf_raise',
    'seated_calf_raise', 'seated_db_calf_raise', 'incline_db_press'];
  for (const id of out) assert.ok(!allProgramExercises(SEED_PROGRAM).some((x) => x.id === id), id);
  assert.deepEqual([find('wed', 'push_up').name, find('wed', 'push_up').notch], ['Incline push-up plus', true]);
});

test('seed: notes are a short warm-up list', () => {
  for (const day of DAYS) {
    const [note, ...rest] = DAY_NOTES[day];
    assert.equal(rest.length, 0, day);
    assert.match(note.title, /^(Warm-up|Opener), about \d+ min$/, day);
    assert.ok(note.items.length >= 4, day);
  }
  for (const day of LIFT_DAYS) assert.ok(DAY_NOTES[day][0].items.some((x) => /side-lying core/.test(x)), day);
  assert.ok(DAY_NOTES.armor[0].items.some((x) => /90-90 breathing/.test(x)));
});

test('newSession: straight sets, and the rest timer moves on once an exercise is done', () => {
  const s = newSession('wed', SEED_PROGRAM, [], { location: 'home' });
  assert.deepEqual(s.entries.map((e) => e.exerciseId), HOME_PROGRAM.wed.map((x) => x.id));
  assert.ok(s.entries.every((e) => !e.target.group));
  const e = (done) => ({ target: {}, sets: done.map((d) => ({ done: d })) });
  const entries = [e([true, false]), e([true, true]), e([true]), e([false])];
  assert.equal(nextUp(entries, 0), null, 'sets left: same exercise');
  assert.equal(nextUp(entries, 1), 3, 'done: the next one with sets left');
  entries[3].sets[0].done = true;
  assert.equal(nextUp(entries, 3), null, 'all done');
});

// ---------- straight-sets update ----------
test('straight-sets update replaces the paired program, gym and home, in the program unit', () => {
  const paired = { ...structuredClone(PAIRED_PROGRAM), unit: 'lb' };
  const { program, changes } = straightSetsUpdate(paired);
  assert.ok(changes.length >= 6);
  assert.ok(changes.some((c) => /Saved programs/.test(c)));
  assert.ok(programsEqual(program, SEED_PROGRAM));
  assert.deepEqual([program.name, program.unit], [SEED_PROGRAM.name, 'lb']);
  assert.ok(programsEqual(paired, PAIRED_PROGRAM), 'input not mutated');
  program.mon[0].sets = 99;
  assert.notEqual(SEED_PROGRAM.mon[0].sets, 99, 'seed not shared');
  const kg = straightSetsUpdate({ ...paired, unit: 'kg' }).program;
  assert.deepEqual([kg.unit, kg.mon.find((x) => x.id === 'leg_press').increment], ['kg', 5]);
  // idempotent, and a no-op on the seed
  assert.deepEqual(straightSetsUpdate(straightSetsUpdate(paired).program).changes, []);
  assert.deepEqual(straightSetsUpdate({ ...SEED_PROGRAM, unit: 'lb' }).changes, []);
  // it saves what it replaces, with those notes, and offers Undo
  const u = PROGRAM_UPDATES.find((x) => x.id === 'straight-sets-2026-11');
  assert.equal(u.apply, straightSetsUpdate);
  assert.notEqual(u.undo, false);
  assert.deepEqual([u.archive.name, u.archive.notes], ['Full body, paired (Oct 2026)', PAIRED_NOTES]);
});

// ---------- lower body + abs update ----------
test('lower-body + abs update rebuilds Mon/Fri gym and Wed home only, keeping my exercises', () => {
  // the program as the straight-sets update shipped it, with my own leg curl
  const old = { ...structuredClone(SEED_PROGRAM), unit: 'kg' };
  const homeMon = programList(SEED_PROGRAM, 'mon', 'home');
  old.mon = [...homeMon.slice(0, 4), { ...find('mon', 'leg_curl'), name: 'My leg curl', cue: 'mine' }, find('mon', 'single_leg_calf_raise')];
  old.fri = homeMon;
  old.home.wed = programList(SEED_PROGRAM, 'wed');
  const { program, changes } = lowerBodyAbsUpdate(old);
  assert.equal(changes.length, 4);
  for (const [loc, day] of [['gym', 'mon'], ['gym', 'fri'], ['home', 'wed']]) {
    assert.deepEqual(programList(program, day, loc).map((x) => x.id), ids(day, loc), `${loc} ${day}`);
  }
  for (const [loc, day] of SLOTS.filter(([l, d]) => !(l === 'gym' && d !== 'wed') && !(l === 'home' && d === 'wed'))) {
    assert.deepEqual(programList(program, day, loc), programList(old, day, loc), `${loc} ${day} untouched`);
  }
  const curl = program.mon.find((x) => x.id === 'leg_curl');
  assert.deepEqual([curl.name, curl.cue, curl.sets, curl.repMin], ['My leg curl', 'mine', 3, 12]);
  assert.equal(program.home.wed.find((x) => x.id === 'bulgarian_split_squat').increment, 2.5, 'new exercises in kg');
  assert.deepEqual(lowerBodyAbsUpdate(program).changes, [], 'idempotent');
  assert.deepEqual(lowerBodyAbsUpdate({ ...SEED_PROGRAM, unit: 'lb' }).changes, [], 'no-op on the seed');
  assert.notEqual(PROGRAM_UPDATES.find((u) => u.id === 'lower-body-abs-2026-11').undo, false);
});

test('every update up to lower-body + abs takes an A/B program to the straight-sets program', () => {
  const ab = { unit: 'lb', A: [{ id: 'leg_press', name: 'Leg press' }], B: [], home: { A: [], B: [] } };
  assert.ok(programsEqual(fullBodyUpdate(ab).program, PAIRED_PROGRAM));
  const upTo = PROGRAM_UPDATES.slice(0, PROGRAM_UPDATES.findIndex((u) => u.id === 'lower-body-abs-2026-11') + 1);
  const r = upTo.reduce((p, u) => u.apply(p).program, ab);
  assert.ok(programsEqual(r, SEED_PROGRAM));
});

// ---------- saved programs ----------
test('saved programs: add once by id, restore in the current unit with its own name and notes', () => {
  const entry = { id: 'x', name: 'Full body, paired (Oct 2026)', savedAt: 1, program: { ...structuredClone(PAIRED_PROGRAM), unit: 'lb' }, notes: PAIRED_NOTES };
  const one = addSavedProgram(undefined, entry);
  assert.deepEqual(one, [entry]);
  assert.equal(addSavedProgram(one, { ...entry, name: 'again' }), one, 'same id: unchanged');
  assert.deepEqual(addSavedProgram(one, { ...entry, id: 'y' }).map((x) => x.id), ['y', 'x'], 'newest first');

  const kg = programFromSaved(entry, 'kg');
  assert.deepEqual([kg.unit, kg.name, kg.notes], ['kg', entry.name, PAIRED_NOTES]);
  assert.equal(kg.mon.find((x) => x.id === 'hack_squat').increment, 5);
  kg.mon[0].sets = 99;
  assert.notEqual(entry.program.mon[0].sets, 99, 'entry not shared');
  assert.ok(programsEqual(programFromSaved(entry, 'lb'), PAIRED_PROGRAM));

  assert.equal(notesFor(kg, 'mon', DAY_NOTES), PAIRED_NOTES.mon, 'a restored program shows its own notes');
  assert.equal(notesFor(SEED_PROGRAM, 'mon', DAY_NOTES), DAY_NOTES.mon);
  assert.deepEqual(notesFor({}, 'sat', DAY_NOTES), []);
});
