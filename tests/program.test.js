import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  programList, allProgramExercises, SLOTS, SLOT_KEYS, DAYS, LIFT_DAYS, noIncrement, isDayProgram, newSession, notesFor,
  updateEverywhere, formatTarget, withProgramList,
} from '../app/js/logic.js';
import { programsEqual } from '../app/js/backup.js';
import { phase1Update, fullBodyUpdate, simpleWeekUpdate, ptUpperUpdate, suitcaseCarryUpdate, carriesCurlsUpdate, rowPressUpdate, PROGRAM_UPDATES } from '../app/js/updates.js';
import { MWF_PROGRAM } from '../app/js/programs/full-body-mwf-2026-12.js';
import { SEED_PROGRAM, HOME_PROGRAM, DAY_NOTES } from '../app/js/programs/phase1-2026-11.js';
import { DEFAULT_SETTINGS, SEED_PROGRAM as CURRENT, MAX_EXERCISES } from '../app/js/seed.js';
import { STRAIGHT_PROGRAM, STRAIGHT_NOTES } from '../app/js/programs/straight-sets-2026-11.js';
import { PHASE1, PHASE1_ID, MUSCLE_LABELS, planWeek, prescribe, volumePlanned, planFor } from '../app/js/plan.js';

const ids = (day, loc = 'gym') => programList(SEED_PROGRAM, day, loc).map((x) => x.id);
const identity = (ex) => Object.fromEntries(Object.entries(ex).filter(([k]) => !SLOT_KEYS.includes(k)));
const weekN = (n) => planWeek(PHASE1, PHASE1.defaultStart, PHASE1.defaultStart + (n - 1) * 7 * 864e5 + 864e5);

// ---------- seed ----------
test('seed: Phase 1, every day well formed, straight sets, tagged for the plan', () => {
  assert.ok(isDayProgram(SEED_PROGRAM) && isDayProgram(SEED_PROGRAM.home));
  assert.equal(SEED_PROGRAM.plan, PHASE1_ID);
  assert.equal(planFor(SEED_PROGRAM), PHASE1);
  assert.deepEqual(Object.keys(SEED_PROGRAM.dayNames), DAYS);
  for (const [loc, day] of SLOTS) {
    const list = programList(SEED_PROGRAM, day, loc);
    assert.ok(list.length >= 9, `${loc} ${day}`);
    assert.equal(new Set(list.map((x) => x.id)).size, list.length, `${loc} ${day} ids unique`);
    for (const ex of list) {
      assert.ok(ex.id && ex.name && ex.sets >= 1 && ex.repMin <= ex.repMax && ex.restSec > 0, ex.id);
      assert.equal('group' in ex, false, `${loc} ${day} ${ex.id}: no pairs`);
      assert.ok(Array.isArray(ex.muscles), `${ex.id}: muscles`);
      for (const m of ex.muscles) assert.ok(m in MUSCLE_LABELS, `${ex.id}: ${m}`);
      assert.ok(ex.shoulder == null || ['rehab', 'load'].includes(ex.shoulder), ex.id);
      if (noIncrement(ex)) assert.equal(ex.increment, 0, ex.id);
      if (day !== 'armor') assert.equal(ex.only, undefined, `${loc} ${day} ${ex.id}: variants are for Armor`);
    }
  }
});

test('seed: a shared id is the same exercise everywhere; only the prescription differs', () => {
  const byId = new Map();
  for (const ex of allProgramExercises(SEED_PROGRAM)) {
    if (byId.has(ex.id)) assert.deepEqual(identity(ex), identity(byId.get(ex.id)), `shared ${ex.id} differs`);
    byId.set(ex.id, ex);
  }
  const lp = (day) => programList(SEED_PROGRAM, day).find((x) => x.id === 'leg_press');
  assert.ok(lp('mon').repMin < lp('fri').repMin, 'Monday’s leg press is the heavier one');
});

test('seed: the days as planned', () => {
  assert.deepEqual(ids('mon'), ['leg_press', 'split_squat', 'leg_curl', 'lat_pull_down', 'db_chest_supported_row', 'cable_lateral_raise', 'single_leg_calf_raise', 'pallof', 'suitcase_carry']);
  assert.deepEqual(ids('wed'), ['hip_thrust', 'kickstand_rdl', 'step_up', 'push_up', 'db_floor_press', 'seated_cable_row', 'tri_pushdown', 'copenhagen_plank', 'dead_bug']);
  assert.deepEqual(ids('fri'), ['leg_press', 'leg_curl', 'cable_hip_abduction', 'lat_pull_down', 'push_up', 'cable_lateral_raise', 'standing_bicep_curl', 'single_leg_calf_raise', 'reverse_crunch']);
  // Home mirrors the gym's patterns, exercise for exercise
  for (const day of LIFT_DAYS) assert.equal(ids(day, 'home').length, ids(day).length, day);
  // Armor: the same at home but for the row to ER and the lateral raise; 90/90 ER is cleared
  const swapHome = { cable_row_er: 'band_row_er', cable_lateral_raise: 'band_lateral_raise' };
  assert.deepEqual(ids('armor').map((id) => swapHome[id] || id), ids('armor', 'home'));
  assert.ok(ids('armor').includes('cable_row_er'));
  // Lateral raises: to 60–70°, rehab rule
  for (const id of ['cable_lateral_raise', 'band_lateral_raise']) {
    const ex = allProgramExercises(SEED_PROGRAM).find((x) => x.id === id);
    assert.match(ex.name, /60–70°/);
    assert.equal(ex.shoulder, 'rehab');
  }
  // Copenhagens: right, right, left, never cut
  const cph = allProgramExercises(SEED_PROGRAM).find((x) => x.id === 'copenhagen_plank');
  assert.equal(cph.fixedSets, true);
  assert.match(cph.cue, /Sets 1–2 right/);
  // flexion work is never first thing in the morning
  for (const id of ['reverse_crunch', 'partial_sit_up', 'assisted_pilates_roll_up']) {
    assert.match(allProgramExercises(SEED_PROGRAM).find((x) => x.id === id).cue, /first hour after waking/, id);
  }
  // single-leg work starts on the right
  for (const id of ['kickstand_rdl', 'split_squat', 'step_up']) {
    assert.match(allProgramExercises(SEED_PROGRAM).find((x) => x.id === id).cue, /^Right (side|leg)/, id);
  }
});

test('seed: Armor 1 and Armor 2, the third lateral-raise day from week 4', () => {
  const armor = (variant, n) => prescribe(SEED_PROGRAM.armor, { day: 'armor', n, info: weekN(n).info, variant }).map((x) => x.id);
  const a1 = armor('armor1', 2);
  const a2 = armor('armor2', 2);
  for (const id of ['bird_dog', 'partial_sit_up']) assert.ok(a1.includes(id) && !a2.includes(id), id);
  for (const id of ['copenhagen_plank', 'assisted_pilates_roll_up']) assert.ok(a2.includes(id) && !a1.includes(id), id);
  assert.ok(!a2.includes('cable_lateral_raise'), 'not before week 4');
  assert.ok(armor('armor2', 4).includes('cable_lateral_raise'));
  assert.ok(!armor('armor1', 4).includes('cable_lateral_raise'));
});

test('seed: weekly sets per muscle group land in the Phase 1 targets at full sets', () => {
  for (const loc of ['gym', 'home']) {
    for (const n of [2, 3, 4, 5]) {
      const v = volumePlanned(SEED_PROGRAM, loc, weekN(n));
      for (const [m, [lo, hi]] of Object.entries(PHASE1.volume)) {
        assert.ok((v[m] || 0) >= lo && (v[m] || 0) <= hi, `${loc} week ${n} ${m}: ${v[m]} not in ${lo}–${hi}`);
      }
    }
  }
  // week 1 is lighter (2 sets), week 6 lighter still (deload), Copenhagens whole in both
  const sum = (v) => Object.values(v).reduce((a, b) => a + b, 0);
  const [w1, w2, w6] = [1, 2, 6].map((n) => volumePlanned(SEED_PROGRAM, 'gym', weekN(n)));
  assert.ok(sum(w1) < sum(w2) && sum(w6) < sum(w2));
  assert.equal(w1.adductors, 6);
  assert.equal(w6.adductors, 6);
});

test('seed: notes are a short warm-up list (Armor adds the bike)', () => {
  for (const day of DAYS) {
    const [note] = DAY_NOTES[day];
    assert.match(note.title, /^(Warm-up|Opener), about \d+ min$/, day);
    assert.ok(note.items.length >= 3, day);
  }
  assert.ok(DAY_NOTES.armor[1].items.some((x) => /Zone 2 bike/.test(x)));
  assert.equal(notesFor(SEED_PROGRAM, 'mon', DAY_NOTES), DAY_NOTES.mon);
  assert.deepEqual(DEFAULT_SETTINGS.planStart, {});
  assert.equal(DEFAULT_SETTINGS.flare, null);
});

test('newSession: a plan-adjusted list and the plan stamp', () => {
  const list = prescribe(SEED_PROGRAM.mon, { day: 'mon', n: 1, info: weekN(1).info });
  const s = newSession('mon', SEED_PROGRAM, [], { list, plan: { id: PHASE1_ID, week: 1 } });
  assert.deepEqual(s.plan, { id: PHASE1_ID, week: 1 });
  assert.ok(s.entries.every((e) => e.sets.length <= 2));
  assert.equal(newSession('mon', SEED_PROGRAM, []).entries[0].sets.length, 3, 'without a list: the program');
  assert.equal('plan' in newSession('mon', SEED_PROGRAM, []), false);
  const deload = newSession('wed', SEED_PROGRAM, [], { deload: true });
  assert.equal(deload.entries.find((e) => e.exerciseId === 'copenhagen_plank').sets.length, 3, 'fixedSets survive a deload');
  assert.equal(deload.entries.find((e) => e.exerciseId === 'hip_thrust').sets.length, 2);
});

test('program editor: editing an exercise elsewhere keeps the slot’s plan fields', () => {
  const lat = SEED_PROGRAM.armor.find((x) => x.id === 'cable_lateral_raise');
  const p = updateEverywhere(SEED_PROGRAM, 'cable_lateral_raise', { ...SEED_PROGRAM.mon.find((x) => x.id === 'cable_lateral_raise'), cue: 'mine' }, ['gym', 'mon']);
  const after = p.armor.find((x) => x.id === 'cable_lateral_raise');
  assert.deepEqual([after.only, after.fromWeek, after.sets, after.cue], [lat.only, lat.fromWeek, lat.sets, 'mine']);
});

// ---------- Phase 1 update ----------
test('Phase 1 update replaces the straight-sets program, gym and home, in the program unit', () => {
  const old = { ...structuredClone(STRAIGHT_PROGRAM), unit: 'lb' };
  const { program, changes } = phase1Update(old);
  assert.ok(changes.length >= 6);
  assert.ok(changes.some((c) => /Saved programs/.test(c)));
  assert.ok(changes.some((c) => /check-in/.test(c)));
  assert.ok(programsEqual(program, SEED_PROGRAM));
  assert.deepEqual([program.name, program.plan, program.unit], [SEED_PROGRAM.name, PHASE1_ID, 'lb']);
  assert.ok(programsEqual(old, STRAIGHT_PROGRAM), 'input not mutated');
  program.mon[0].sets = 99;
  assert.notEqual(SEED_PROGRAM.mon[0].sets, 99, 'seed not shared');
  const kg = phase1Update({ ...old, unit: 'kg' }).program;
  assert.deepEqual([kg.unit, kg.mon.find((x) => x.id === 'leg_press').increment], ['kg', 5]);
  assert.deepEqual(phase1Update(phase1Update(old).program).changes, [], 'idempotent');
  assert.deepEqual(phase1Update({ ...SEED_PROGRAM, unit: 'lb' }).changes, [], 'no-op on the seed');
  const u = PROGRAM_UPDATES.find((x) => x.id === 'phase1-2026-11');
  assert.ok(PROGRAM_UPDATES.includes(u));
  assert.equal(u.apply, phase1Update);
  assert.notEqual(u.undo, false);
  assert.deepEqual([u.archive.name, u.archive.notes], ['Straight sets: hips, shoulder, muscle (Nov 2026)', STRAIGHT_NOTES]);
});

test('every update in order takes an A/B program to the current seed', () => {
  const ab = { unit: 'lb', A: [{ id: 'leg_press', name: 'Leg press' }], B: [], home: { A: [], B: [] } };
  assert.ok(isDayProgram(fullBodyUpdate(ab).program));
  const r = PROGRAM_UPDATES.reduce((p, u) => u.apply(p).program, ab);
  assert.ok(programsEqual(r, CURRENT));
  assert.equal(r.id, CURRENT.id);
});

test('exercises that are the same keep their id, so history carries over', () => {
  const old = new Set(allProgramExercises(STRAIGHT_PROGRAM).map((x) => x.id));
  for (const id of ['leg_press', 'leg_curl', 'split_squat', 'kickstand_rdl', 'lat_pull_down', 'push_up', 'pallof',
    'single_leg_calf_raise', 'copenhagen_plank', 'dead_bug', 'reverse_crunch', 'partial_sit_up', 'cable_row_er',
    'side_lying_cuff_supersets', 'bird_dog', 'side_plank', 'hip_flexor_stretch', 'db_chest_supported_row', 'standing_bicep_curl']) {
    assert.ok(old.has(id), id);
    assert.ok(allProgramExercises(SEED_PROGRAM).some((x) => x.id === id), id);
  }
});

test('frozen five-exercise MWF program still covers full body, shoulder and trunk in five slots', () => {
  for (const loc of ['gym', 'home']) {
    for (const day of LIFT_DAYS) {
      const list = programList(MWF_PROGRAM, day, loc);
      assert.equal(list.length, 5);
      for (const muscles of [['quads', 'glutes'], ['back'], ['chest'], ['core']]) {
        assert.ok(list.some(ex => ex.muscles.some(m => muscles.includes(m))), loc + ' ' + day);
      }
    }
  }
  const migrated = simpleWeekUpdate({ ...SEED_PROGRAM, unit: 'kg' }).program;
  assert.equal(migrated.unit, 'kg');
  assert.equal(migrated.id, MWF_PROGRAM.id);
  assert.equal(simpleWeekUpdate(CURRENT).program, CURRENT, 'does not undo the PT update');
});

test('PT program: row, press, row to ER, pushdown, dead hang every day; curls and KB carry Mon/Fri; legs first', () => {
  const PT = { 'Bottoms-up kettlebell carry': [10, 10], 'triceps pushdown': [10, 12], 'Single-arm bent-over row': [10, 12],
    'row to external rotation': [10, 12], 'Dead hang': [10, 10], 'DB curl': [10, 10] };
  for (const loc of ['gym', 'home']) {
    const days = Object.fromEntries(LIFT_DAYS.map((d) => [d, programList(CURRENT, d, loc)]));
    const on = (re) => LIFT_DAYS.filter((d) => days[d].some((ex) => re.test(ex.name)));
    for (const d of LIFT_DAYS) {
      assert.ok(days[d].length <= MAX_EXERCISES, `${loc} ${d}`);
      assert.ok(days[d][0].muscles.some((m) => ['quads', 'hamstrings', 'glutes'].includes(m)), `${loc} ${d} starts with legs`);
      assert.equal(new Set(days[d].map((ex) => ex.id)).size, days[d].length);
      assert.ok(days[d].some((ex) => ex.muscles.some((m) => ['quads', 'hamstrings', 'glutes'].includes(m))), `${loc} ${d} has legs`);
      assert.ok(days[d].some((ex) => ex.shoulder), `${loc} ${d} has upper body`);
    }
    for (const [name, [lo, hi]] of Object.entries(PT)) {
      const want = /curl|kettlebell/i.test(name) ? ['mon', 'fri'] : LIFT_DAYS;
      assert.deepEqual(on(new RegExp(name)), want, `${loc}: ${name}`);
      const hits = LIFT_DAYS.flatMap((d) => days[d].filter((ex) => ex.name.includes(name)));
      for (const ex of hits) assert.deepEqual([ex.sets, ex.repMin, ex.repMax], [3, lo, hi], `${loc}: ${name}`);
    }
    assert.deepEqual(on(loc === 'gym' ? /^Landmine press/ : /floor press/), LIFT_DAYS, `${loc}: a press every day`);
    assert.deepEqual(on(/chest-supported/i), []);
    assert.deepEqual(on(/Split squat/), ['mon']);
    assert.deepEqual(on(/RDL/), ['wed']);
    assert.deepEqual(on(/calf raise/), ['mon', 'fri']);
    assert.deepEqual(on(/Suitcase carry/), ['wed'], `${loc}: one carry a session`);
    for (const d of LIFT_DAYS) assert.equal(days[d].filter((ex) => /carry/i.test(ex.name)).length, 1, `${loc} ${d}: one carry`);
    assert.deepEqual(on(loc === 'gym' ? /Leg press/ : /Goblet squat/), ['fri']);
    assert.deepEqual(programList(CURRENT, 'armor', loc), []);
  }
  const carry = programList(CURRENT, 'mon', 'gym').find((ex) => ex.id === 'bottoms_up_kb_carry');
  assert.equal(formatTarget(carry), '3 × 10 yd/side');
  assert.equal(carry.startWeight, 12);
});

test('PT update: replaces the MWF program in its unit, keeps ids, saves the old one, offers Undo', () => {
  const r = ptUpperUpdate({ ...structuredClone(MWF_PROGRAM), unit: 'kg' });
  assert.equal(r.changes.length, 1);
  assert.equal(r.program.id, CURRENT.id);
  assert.equal(r.program.unit, 'kg');
  const carry = programList(r.program, 'fri', 'home').find((ex) => ex.id === 'bottoms_up_kb_carry');
  assert.equal(carry.startWeight, 5.5, '12 lb in kg');
  assert.equal(ptUpperUpdate(r.program).program, r.program, 'idempotent');
  const u = PROGRAM_UPDATES.find((x) => x.id === 'pt-upper-2026-12');
  assert.equal(u.apply, ptUpperUpdate);
  assert.notEqual(u.undo, false);
  assert.ok(u.archive.name);
  // Exercises the user already logged keep their ids.
  for (const id of ['split_squat', 'kickstand_rdl', 'leg_press', 'goblet_squat', 'single_leg_calf_raise', 'db_floor_press',
    'cable_row_er', 'band_row_er', 'tri_pushdown', 'band_pushdown', 'standing_bicep_curl']) {
    assert.ok(allProgramExercises(CURRENT).some((x) => x.id === id), id);
  }
});

test('suitcase carry update: appended to Mon/Wed/Fri gym and home, keeping edits; idempotent', () => {
  // The PT program as deployed before this update, with an edit of the user's.
  const without = (list) => list.filter((ex) => ex.id !== 'suitcase_carry');
  let deployed = { ...structuredClone(preCarriesCurls()), unit: 'kg' };
  for (const [loc, day] of SLOTS) deployed = withProgramList(deployed, day, loc, without(programList(deployed, day, loc)));
  deployed = withProgramList(deployed, 'wed', 'gym', programList(deployed, 'wed', 'gym').map((ex) => (ex.id === 'dead_hang' ? { ...ex, repMax: 20 } : ex)));
  const r = suitcaseCarryUpdate(deployed);
  assert.equal(r.changes.length, 1);
  for (const loc of ['gym', 'home']) {
    for (const day of LIFT_DAYS) {
      const list = programList(r.program, day, loc);
      assert.equal(list.at(-1).id, 'suitcase_carry', `${loc} ${day} ends with the carry`);
      assert.equal(list.filter((ex) => ex.id === 'suitcase_carry').length, 1);
      assert.ok(list.length <= MAX_EXERCISES);
      assert.deepEqual(list.slice(0, -1), programList(deployed, day, loc), `${loc} ${day}: rest unchanged`);
    }
  }
  assert.equal(programList(r.program, 'wed', 'gym').find((ex) => ex.id === 'dead_hang').repMax, 20, 'user edit kept');
  assert.equal(programList(r.program, 'mon', 'gym').at(-1).increment, 2.5, 'increment in kg');
  assert.deepEqual(suitcaseCarryUpdate(r.program).changes, [], 'idempotent');
  assert.deepEqual(suitcaseCarryUpdate(CURRENT).changes, [], 'no-op on the seed');
  const u = PROGRAM_UPDATES.find((x) => x.id === 'suitcase-carry-2026-12');
  assert.equal(u.apply, suitcaseCarryUpdate);
  assert.notEqual(u.undo, false);
});

// The program as deployed before the carries/curls change: PT six every day,
// suitcase carry at the end of every day.
function preCarriesCurls() {
  let p = structuredClone(CURRENT);
  for (const loc of ['gym', 'home']) {
    const mon = programList(CURRENT, 'mon', loc);
    const curl = mon.find((ex) => ex.id === 'standing_bicep_curl');
    const kb = mon.find((ex) => ex.id === 'bottoms_up_kb_carry');
    const suitcase = programList(CURRENT, 'wed', loc).find((ex) => ex.id === 'suitcase_carry');
    for (const day of ['mon', 'fri']) p = withProgramList(p, day, loc, [...programList(CURRENT, day, loc), suitcase]);
    const wed = programList(CURRENT, 'wed', loc).filter((ex) => ex.id !== 'suitcase_carry');
    const hang = wed.findIndex((ex) => ex.id === 'dead_hang');
    p = withProgramList(p, 'wed', loc, [...wed.slice(0, hang), curl, wed[hang], kb, ...wed.slice(hang + 1), suitcase]);
  }
  return p;
}

test('carries/curls update: suitcase Wed, KB carry and curls Mon/Fri; keeps edits; idempotent', () => {
  let deployed = preCarriesCurls();
  assert.equal(programList(deployed, 'wed', 'gym').length, 9);
  deployed = withProgramList(deployed, 'wed', 'gym', programList(deployed, 'wed', 'gym').map((ex) => (ex.id === 'dead_hang' ? { ...ex, repMax: 20 } : ex)));
  const r = carriesCurlsUpdate(deployed);
  assert.equal(r.changes.length, 1);
  for (const loc of ['gym', 'home']) {
    for (const day of LIFT_DAYS) {
      const ids = (prog) => programList(prog, day, loc).map((ex) => ex.id);
      assert.deepEqual(ids(r.program), ids(CURRENT), `${loc} ${day} matches the seed`);
    }
  }
  assert.equal(programList(r.program, 'wed', 'gym').find((ex) => ex.id === 'dead_hang').repMax, 20, 'user edit kept');
  assert.deepEqual(carriesCurlsUpdate(r.program).changes, [], 'idempotent');
  assert.deepEqual(carriesCurlsUpdate(CURRENT).changes, [], 'no-op on the seed');
  // Someone who undid the suitcase-carry update still gets it on Wednesday.
  let undone = deployed;
  for (const [loc, day] of SLOTS) undone = withProgramList(undone, day, loc, programList(undone, day, loc).filter((ex) => ex.id !== 'suitcase_carry'));
  const r2 = carriesCurlsUpdate({ ...undone, unit: 'kg' });
  assert.equal(programList(r2.program, 'wed', 'home').at(-1).id, 'suitcase_carry');
  assert.equal(programList(r2.program, 'wed', 'home').at(-1).increment, 2.5, 'increment in kg');
  assert.ok(!programList(r2.program, 'mon', 'home').some((ex) => ex.id === 'suitcase_carry'));
  const u = PROGRAM_UPDATES.find((x) => x.id === 'carries-curls-2026-12');
  assert.equal(u.apply, carriesCurlsUpdate);
  assert.notEqual(u.undo, false);
});

// The program as deployed before the single-arm row and landmine press.
function preRowPress() {
  let p = structuredClone(CURRENT);
  const old = MWF_PROGRAM.mon.concat(MWF_PROGRAM.wed, MWF_PROGRAM.fri).find((ex) => ex.id === 'db_chest_supported_row');
  for (const loc of ['gym', 'home']) for (const day of LIFT_DAYS) {
    p = withProgramList(p, day, loc, programList(p, day, loc)
      .filter((ex) => !['landmine_press', 'db_floor_press'].includes(ex.id))
      .map((ex) => (ex.id === 'single_arm_db_row' ? { ...old, sets: 3, repMin: 10, repMax: 12, restSec: 75 } : ex)));
  }
  return p;
}

test('row/press update: replaces every chest-supported row, adds a press each day; keeps edits; idempotent', () => {
  let deployed = preRowPress();
  // The October row swapped in on Monday with its own sets, and an unrelated edit on Friday.
  deployed = withProgramList(deployed, 'mon', 'gym', programList(deployed, 'mon', 'gym').map((ex) => (
    ex.id === 'db_chest_supported_row' ? { id: 'cs_row', name: 'Chest-supported row', increment: 5, sets: 4, repMin: 8, repMax: 10, restSec: 90 } : ex)));
  deployed = withProgramList(deployed, 'fri', 'gym', programList(deployed, 'fri', 'gym').map((ex) => (ex.id === 'dead_hang' ? { ...ex, repMax: 20 } : ex)));
  const before = structuredClone(deployed);
  const r = rowPressUpdate(deployed);
  assert.deepEqual(deployed, before, 'input untouched');
  assert.equal(r.changes.length, 1);
  for (const loc of ['gym', 'home']) for (const day of LIFT_DAYS) {
    const ids = (prog) => programList(prog, day, loc).map((ex) => ex.id);
    assert.deepEqual(ids(r.program), ids(CURRENT), `${loc} ${day} matches the seed`);
    assert.ok(ids(r.program).length <= MAX_EXERCISES);
  }
  const row = programList(r.program, 'mon', 'gym')[1];
  assert.deepEqual([row.id, row.sets, row.repMin, row.repMax, row.restSec], ['single_arm_db_row', 4, 8, 10, 90], 'slot sets and reps kept');
  assert.equal(programList(r.program, 'fri', 'gym').find((ex) => ex.id === 'dead_hang').repMax, 20, 'user edit kept');
  assert.deepEqual(rowPressUpdate(r.program), { program: r.program, changes: [] }, 'idempotent');
  assert.deepEqual(rowPressUpdate(CURRENT).changes, [], 'no-op on the seed');
  // In kg; a press the user already added isn't doubled; a removed row isn't brought back.
  let kg = withProgramList({ ...preRowPress(), unit: 'kg' }, 'wed', 'gym', [{ id: 'landmine_press', name: 'Mine', sets: 2 }]);
  kg = rowPressUpdate(kg).program;
  assert.deepEqual(programList(kg, 'wed', 'gym'), [{ id: 'landmine_press', name: 'Mine', sets: 2 }]);
  assert.equal(programList(kg, 'mon', 'gym')[1].increment, 2.5);
});
