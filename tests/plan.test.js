import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestWeight, DAY } from '../app/js/logic.js';
import {
  PHASE1, PHASE1_ID, planWeek, shiftStart, armorVariant, flareState, prescribe, shoulderFlag, suggestFlare,
  progressionHold, weekProgress, volumeDone, dateKey, addDays, weekDates, bikeTarget,
} from '../app/js/plan.js';
import { buildCheckin } from '../app/js/report.js';
import { SEED_PROGRAM } from '../app/js/programs/phase1-2026-11.js';
import { DEFAULT_SETTINGS } from '../app/js/seed.js';

const START = PHASE1.defaultStart; // Mon Nov 30 2026, local midnight
const on = (day, hour = 18) => addDays(START, day) + hour * 3600e3; // day 0 = Mon Nov 30
const lateral = SEED_PROGRAM.mon.find((x) => x.id === 'cable_lateral_raise'); // 3 × 15–20, rehab
const pulldown = SEED_PROGRAM.mon.find((x) => x.id === 'lat_pull_down'); // load
const legPress = SEED_PROGRAM.mon.find((x) => x.id === 'leg_press');

let n = 0;
function sess(day, at, entries, extra = {}) {
  return {
    id: `s${++n}`, day, startedAt: at, finishedAt: at + 3600e3, deload: false, unit: 'lb', location: 'gym',
    entries: Object.entries(entries).map(([exerciseId, sets]) => ({
      exerciseId, note: '', target: SEED_PROGRAM.mon.find((x) => x.id === exerciseId) || { id: exerciseId, muscles: [] },
      get name() { return this.target.name || exerciseId; },
      sets: sets.map(([weight, reps]) => ({ weight, reps, done: true })),
    })),
    ...extra,
  };
}

// ---------- weeks ----------
test('planWeek: week numbers from the start Monday, holding after week 6', () => {
  assert.equal(dateKey(START), '2026-11-30');
  assert.equal(new Date(START).getDay(), 1, 'a Monday');
  const wk = (day) => planWeek(PHASE1, START, on(day));
  assert.deepEqual([wk(0).n, wk(6).n, wk(7).n, wk(35).n], [1, 1, 2, 6]);
  assert.equal(wk(-3).n, 1, 'before the start counts as week 1');
  assert.equal(wk(1).info.sets, 'cap2');
  assert.equal(wk(35).info.sets, 'deload');
  assert.equal(dateKey(wk(9).from), '2026-12-07');
  assert.equal(dateKey(wk(9).to), '2026-12-14');
  const after = wk(43);
  assert.deepEqual([after.n, after.over, after.info.title, after.info.sets], [7, true, PHASE1.holding.title, 'full']);
  assert.equal(planWeek(PHASE1, null, on(0)), null);
  // a start mid-week snaps to its Monday
  assert.equal(planWeek(PHASE1, on(3), on(7)).n, 2);
  // across a DST change (US: Mar 8 2026)
  const mar2 = new Date(2026, 2, 2).getTime();
  assert.equal(planWeek(PHASE1, mar2, new Date(2026, 2, 9, 8).getTime()).n, 2);
  assert.equal(planWeek(PHASE1, mar2, new Date(2026, 2, 15, 23).getTime()).n, 2);
});

test('shiftStart: repeat a week (later start) or skip ahead (earlier start)', () => {
  assert.equal(planWeek(PHASE1, shiftStart(START, 1), on(15)).n, 2, 'repeat: week 3 becomes week 2 again');
  assert.equal(planWeek(PHASE1, shiftStart(START, -1), on(1)).n, 2);
  assert.equal(dateKey(shiftStart(on(2), 0)), '2026-11-30');
});

test('weeks: targets and rules as planned', () => {
  const [w1, w2, w3, w4, w5, w6] = PHASE1.weeks;
  assert.deepEqual(PHASE1.weeks.map((w) => w.n), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(PHASE1.weeks.map((w) => w.progression), [false, false, true, true, true, false]);
  assert.deepEqual([bikeTarget(w1), bikeTarget(w2), bikeTarget(w3), bikeTarget(w6)], [60, 70, 100, 60]);
  assert.equal(w5.intervals, true);
  assert.equal(w3.saturday.pack, 10);
  assert.match(w4.shoulder, /Thursday/);
  assert.equal(PHASE1.tests.length, 8);
  assert.match(PHASE1.tests.find((t) => t.id === 'pulldown').text, /half your bodyweight/, 'no bodyweight number in the public repo');
});

// ---------- prescriptions ----------
test('prescribe: week 1 caps at 2 sets (not Copenhagens), the flare halves shoulder work', () => {
  const info = (k) => PHASE1.weeks[k - 1];
  const w1 = prescribe(SEED_PROGRAM.wed, { day: 'wed', n: 1, info: info(1) });
  assert.ok(w1.every((x) => x.sets <= 2 || x.id === 'copenhagen_plank'));
  assert.equal(w1.find((x) => x.id === 'copenhagen_plank').sets, 3);
  const cut = prescribe(SEED_PROGRAM.wed, { day: 'wed', n: 3, info: info(3), flare: 'cut' });
  const sets = (list, id) => list.find((x) => x.id === id).sets;
  assert.equal(sets(cut, 'push_up'), 2, '3 → 2');
  assert.equal(sets(cut, 'tri_pushdown'), 1, '2 → 1');
  assert.equal(sets(cut, 'hip_thrust'), 3, 'legs untouched');
  const rebuild = prescribe(SEED_PROGRAM.wed, { day: 'wed', n: 3, info: info(3), flare: 'rebuild' });
  assert.equal(sets(rebuild, 'push_up'), 3);
  const same = prescribe(SEED_PROGRAM.mon, { day: 'mon', n: 3, info: info(3) });
  assert.equal(same[0], SEED_PROGRAM.mon[0], 'unchanged exercises are passed through');
});

test('armorVariant: the first Armor of the week is Armor 1, the second Armor 2', () => {
  assert.equal(armorVariant([], on(1)), 'armor1');
  const tue = sess('armor', on(1), {});
  assert.equal(armorVariant([tue], on(3)), 'armor2');
  assert.equal(armorVariant([tue], on(8)), 'armor1', 'new week');
  assert.equal(armorVariant([tue, sess('mon', on(2), {})], on(3)), 'armor2', 'lifting days don’t count');
  assert.equal(armorVariant([{ ...tue, finishedAt: null }], on(3)), 'armor1', 'unfinished doesn’t count');
});

// ---------- flare ----------
test('flareState: cut days 1–5, rebuild days 6–14, then off', () => {
  const f = { startedAt: on(0, 7) };
  assert.equal(flareState(null, on(0)), null);
  assert.deepEqual([flareState(f, on(0, 8)).phase, flareState(f, on(0, 8)).day], ['cut', 1]);
  assert.equal(flareState(f, on(4, 8)).phase, 'cut');
  assert.deepEqual([flareState(f, on(5, 8)).phase, flareState(f, on(5, 8)).day], ['rebuild', 6]);
  assert.equal(flareState(f, on(13, 8)).phase, 'rebuild');
  assert.equal(flareState(f, on(14, 8)), null);
});

test('shoulderFlag and suggestFlare read the daily log', () => {
  const d = (day) => dateKey(on(day));
  assert.equal(shoulderFlag({}, on(5)), null);
  assert.equal(shoulderFlag({ [d(3)]: { pinch: true } }, on(5)), d(3), 'within 3 days');
  assert.equal(shoulderFlag({ [d(2)]: { pinch: true } }, on(5)), null, 'older');
  assert.equal(shoulderFlag({ [d(5)]: { shoulder: 4 } }, on(5)), d(5));
  assert.equal(shoulderFlag({ [d(5)]: { shoulder: 3, night: true } }, on(5)), d(5));
  const base = { [d(1)]: { shoulder: 2 }, [d(2)]: { shoulder: 1 }, [d(3)]: { shoulder: 2 } };
  assert.equal(suggestFlare({ ...base, [d(4)]: { shoulder: 4 } }, on(4)), true, '2 above the median');
  assert.equal(suggestFlare({ ...base, [d(4)]: { shoulder: 3 } }, on(4)), false);
  assert.equal(suggestFlare({ [d(4)]: { shoulder: 4 } }, on(4)), false, 'too few days for a baseline');
  assert.equal(suggestFlare({ [d(4)]: { shoulder: 5 } }, on(4)), true);
  assert.equal(suggestFlare({ [d(4)]: { night: true } }, on(4)), true);
  assert.equal(suggestFlare({}, on(4)), false);
});

// ---------- progression ----------
test('progressionHold: weeks 1–2 hold, shoulder drills need 2 in a row, flags and flares hold upper body', () => {
  const top = [[5, 20], [5, 20], [5, 20]];
  const short = [[5, 20], [5, 18], [5, 17]];
  const wk = (day) => planWeek(PHASE1, START, on(day));
  const ctx = (sessions, day, extra = {}) => ({ sessions, daily: {}, week: wk(day), flare: null, now: on(day), units: 'lb', ...extra });
  assert.match(progressionHold(legPress, ctx([], 2)), /Week 1/);
  assert.match(progressionHold(legPress, ctx([], 9)), /Week 2/);
  assert.equal(progressionHold(legPress, ctx([], 16)), null, 'week 3');
  const once = [sess('mon', on(14), { cable_lateral_raise: short }), sess('fri', on(18), { cable_lateral_raise: top })];
  assert.match(progressionHold(lateral, ctx(once, 21)), /2 sessions in a row/);
  const twice = [...once, sess('mon', on(21), { cable_lateral_raise: top })];
  assert.equal(progressionHold(lateral, ctx(twice, 22)), null);
  assert.equal(progressionHold(pulldown, ctx(once, 21)), null, 'a load exercise needs only once');
  const daily = { [dateKey(on(21))]: { pinch: true } };
  assert.match(progressionHold(pulldown, ctx(twice, 22, { daily })), /Shoulder flag/);
  assert.equal(progressionHold(legPress, ctx(twice, 22, { daily })), null, 'legs carry on');
  assert.match(progressionHold(lateral, ctx(twice, 22, { flare: { phase: 'rebuild' } })), /Flare/);
  // in the app: suggestWeight keeps the weight and says why
  const sug = suggestWeight(lateral, once, { units: 'lb', hold: (ex) => progressionHold(ex, ctx(once, 21)) });
  assert.deepEqual([sug.hitTop, sug.increase, sug.weight], [true, false, 5]);
  assert.match(sug.held, /in a row/);
  const go = suggestWeight(lateral, twice, { units: 'lb', hold: (ex) => progressionHold(ex, ctx(twice, 22)) });
  assert.deepEqual([go.increase, go.weight, go.held], [true, 7.5, null]);
});

// ---------- weekly progress ----------
test('weekProgress and volumeDone: sessions, bike, ruck, habits, sets per muscle', () => {
  const wk = planWeek(PHASE1, START, on(16)); // week 3
  const sessions = [
    sess('mon', on(14), { leg_press: [[200, 12], [200, 12], [200, 10]], lat_pull_down: [[70, 12]] }),
    sess('mon', on(14, 20), {}), // a second Monday counts once
    sess('armor', on(15), {}),
    sess('wed', on(7), { leg_press: [[1, 1]] }), // last week
  ];
  const daily = {
    [dateKey(on(15))]: { bike: 40, min: true, walk: true },
    [dateKey(on(17))]: { bike: 40, intervals: true, min: true, shoulder: 4 },
    [dateKey(on(19))]: { ruck: 70, pack: 10, min: true },
    [dateKey(on(20))]: { ruck: 30 },
  };
  const pr = weekProgress(wk, sessions, daily);
  assert.deepEqual(
    [pr.lifts, pr.armor, pr.bike, pr.bikeTarget, pr.intervals, pr.ruck, pr.pack, pr.minDays, pr.walkDays, pr.logged, pr.flags],
    [1, 1, 80, 100, true, 70, 10, 3, 1, 4, 1]);
  const v = volumeDone(sessions, wk.from, wk.to);
  assert.deepEqual(v, { quads: 3, back: 1 });
  assert.deepEqual(weekDates(wk.from)[0], '2026-12-14');
});

// ---------- check-in report ----------
test('buildCheckin: both plan weeks, sessions set by set, the daily log, volume, flare and tests', () => {
  const settings = { ...DEFAULT_SETTINGS, planStart: { [PHASE1_ID]: START }, planTests: { [PHASE1_ID]: { bike: true } }, flare: { startedAt: on(8, 7) } };
  const sessions = [
    sess('mon', on(7), { leg_press: [[200, 12], [200, 12], [200, 12]] }, { plan: { id: PHASE1_ID, week: 2 } }),
    sess('armor', on(8), {}, { plan: { id: PHASE1_ID, week: 2, variant: 'armor1', flare: 'cut' } }),
    sess('mon', on(0), { leg_press: [[180, 12], [180, 11]] }, { plan: { id: PHASE1_ID, week: 1 } }),
  ];
  sessions[0].entries[0].note = 'left hip | fine';
  const daily = { [dateKey(on(8))]: { min: true, shoulder: 5, pinch: true, bike: 35, note: 'sore' } };
  const text = buildCheckin({ program: SEED_PROGRAM, settings, sessions, daily }, on(9));
  assert.match(text, /^# Gym Tracker check-in · 2026-12-09/);
  assert.match(text, /week 1 began 2026-11-30 · now week 2 of 6/);
  assert.match(text, /Flare protocol: cut \(day 2, since 2026-12-08\)/);
  assert.match(text, /## Week 1 of 6: Find your weights/);
  assert.match(text, /## Week 2 of 6: Full sets .*in progress/);
  assert.match(text, /- Leg press \[3 × 8–12\]: 200 lb — 12, 12, 12 · top of range · “left hip \/ fine”/);
  assert.match(text, /- Leg press \[2 × 8–12\]: 180 lb — 12, 11\n/, "week 1: 2 sets");
  assert.match(text, /### Tue, Dec 8 · Armor \(Armor 1\) · gym · 60 min · flare cut/);
  assert.match(text, /### Mon, Dec 7 · Monday \(Strength A\) · gym/);
  assert.match(text, /\| 12-08 \| ✓ \|  \| 5 \|  \| ✓ \|  \| 35 \|  \| sore \|/);
  assert.match(text, /- Bike: 35\/70 min \(2 × 35\)/);
  assert.match(text, /\| Quads \| 3 \| 12 \| 10–14 \|/);
  assert.match(text, /- \[x\] 45 min zone 2 bike feels easy/);
  assert.match(text, /- \[ \] Lat pulldown 3 × 12/);
  // without a plan: the last 14 days
  const plain = buildCheckin({ program: { name: 'Old' }, settings: DEFAULT_SETTINGS, sessions, daily: {} }, on(9));
  assert.match(plain, /No training plan active/);
  assert.equal((plain.match(/^### /gm) || []).length, 3);
});

test('dates: dateKey and addDays are local and DST-safe', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 59).getTime()), '2026-01-05');
  assert.equal(dateKey(addDays(new Date(2026, 2, 7, 12).getTime(), 1)), '2026-03-08');
  assert.equal(dateKey(addDays(new Date(2026, 2, 7, 12).getTime(), 2)), '2026-03-09');
  assert.equal(addDays(on(0, 12), 0), START);
  assert.ok(DAY > 0);
});
