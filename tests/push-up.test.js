import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteText, barHeight, renameInSession, makeEntry, editEntry, formatSets, suggestWeight, exerciseHistory, lastPerformance, programList, withProgramList, allProgramExercises } from '../app/js/logic.js';
import { pushUpUpdate, PROGRAM_UPDATES } from '../app/js/updates.js';
import { toCSV, planImport } from '../app/js/backup.js';
import { MWF_PROGRAM } from '../app/js/programs/full-body-mwf-2026-12.js';
import { SEED_PROGRAM as PHASE1 } from '../app/js/programs/phase1-2026-11.js';
import { SEED_PROGRAM as CURRENT } from '../app/js/seed.js';

const OLD = allProgramExercises(PHASE1).find((x) => x.id === 'push_up');
const NEW = allProgramExercises(pushUpUpdate(PHASE1).program).find((x) => x.id === 'push_up');
const T0 = new Date(2027, 0, 1, 18).getTime();
let n = 0;
const sess = (at, target, sets, extra = {}) => ({ id: `h${++n}`, day: 'fri', startedAt: at, finishedAt: at + 1000, deload: false, unit: 'lb', location: 'gym',
  entries: [{ exerciseId: 'push_up', name: target.name, target, note: '', sets: sets.map(([weight, reps]) => ({ weight, reps, done: true })), ...extra }] });

test('pushUpUpdate: renames everywhere, keeps the id, sets and the rest; idempotent', () => {
  let p = withProgramList(MWF_PROGRAM, 'mon', 'home', [{ ...OLD, sets: 4 }]);
  const before = structuredClone(p);
  const r = pushUpUpdate(p);
  assert.deepEqual(p, before, 'input untouched');
  assert.equal(r.changes.length, 1);
  assert.ok(!allProgramExercises(r.program).some((x) => /plus/i.test(x.name)));
  const ex = programList(r.program, 'mon', 'home')[0];
  assert.deepEqual(ex, { ...OLD, sets: 4, name: 'Incline push-up', cue: OLD.cue.replace('drop the bar a notch', 'lower the bar') });
  assert.ok(!/notch/i.test(ex.cue));
  assert.deepEqual(pushUpUpdate(r.program), { program: r.program, changes: [] });
  assert.deepEqual(pushUpUpdate(CURRENT).changes, [], 'no push-up, no notice');
  const mine = withProgramList(CURRENT, 'mon', 'gym', [{ id: 'push_up', name: 'Push-ups on the rack', notch: true }]);
  assert.deepEqual(pushUpUpdate(mine).changes, [], 'your own name is kept');
  assert.equal(PROGRAM_UPDATES.find((u) => u.id === 'push-up-height-2027-01').apply, pushUpUpdate);
});

test('bar height: free text, carried to the next workout', () => {
  const first = makeEntry(NEW, []);
  assert.equal(first.height, '');
  assert.ok(first.sets.every((s) => s.weight === null));
  const done = sess(T0, NEW, [[null, 15], [null, 12]], { height: 'hip height, 4th hole' });
  assert.equal(makeEntry(NEW, [done]).height, 'hip height, 4th hole');
  assert.ok(!('height' in makeEntry(programList(CURRENT, 'mon', 'gym')[0], [])), 'only on bar-height exercises');
  const last = lastPerformance('push_up', [done]);
  assert.equal(formatSets(last.sets, 'lb', NEW, last.height), 'hip height, 4th hole — 15, 12 reps');
  assert.equal(formatSets(last.sets, 'lb', NEW, ''), '15, 12 reps');
  const top = sess(T0, NEW, [[null, 15], [null, 15], [null, 15]], { height: 'hip' });
  const s = suggestWeight({ ...NEW, sets: 3, repMax: 15 }, [top]);
  assert.deepEqual([s.hitTop, s.increase], [true, false], 'still flags when to lower the bar');
  assert.match(toCSV([done]).split('\r\n')[1], /,"hip height, 4th hole"$/);
});

test('bar height: old notch numbers still read, and become the starting text', () => {
  const old = sess(T0, OLD, [[14, 15], [14, 12]]);
  assert.equal(barHeight(old.entries[0]), 'Notch 14');
  assert.equal(makeEntry(NEW, [old]).height, 'Notch 14');
  const [h] = exerciseHistory('push_up', [old]);
  assert.equal(formatSets(h.sets, 'lb', NEW, h.height), 'notch 14 — 15, 12');
  assert.equal(h.top, null, 'not a load in lb');
  // Editing a workout in progress moves the number into the text; clearing the text stays cleared.
  const { entry } = editEntry(old.entries[0], NEW, 2);
  assert.equal(entry.height, 'Notch 14');
  assert.ok(entry.sets.every((s) => s.weight === null));
  assert.equal(barHeight({ ...entry, height: '' }), '');
  assert.ok(!('height' in editEntry(entry, { ...NEW, notch: false }, 2).entry), 'dropped when the load type changes');
});

test('renameInSession: only the name and cue change; an old backup still matches', () => {
  const old = sess(T0, OLD, [[14, 15]]);
  const copy = structuredClone(old);
  const now = renameInSession(old);
  assert.deepEqual(old, copy, 'input untouched');
  assert.equal(now.entries[0].name, 'Incline push-up');
  assert.deepEqual(now.entries[0].sets, old.entries[0].sets);
  assert.equal(planImport([now], [renameInSession(copy)]).identical, 1);
});

test('deleteText: removes whole characters in free text', () => {
  assert.deepEqual(deleteText('hip 💪', 6, 6), { value: 'hip ', caret: 4 });
  assert.deepEqual(deleteText('hip 👍🏽!', 8, 8), { value: 'hip !', caret: 4 });
  assert.deepEqual(deleteText('💪 hip', 0, 0, false), { value: ' hip', caret: 0 });
  assert.deepEqual(deleteText('12', 2, 2), { value: '1', caret: 1 });
  assert.deepEqual(deleteText('', 0, 0), { value: '', caret: 0 });
});
