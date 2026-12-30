// Training plan: which week you're in and what it changes. Pure (no DOM, no
// storage) and unit-tested. The program says *what* (program.plan names the
// plan); this file says *how much, this week*:
// - week rules: week 1 caps sets at 2, week 6 is a deload, exercises with
//   `fromWeek` join later, Armor alternates two variants (`only`);
// - the flare protocol: 5 days of half shoulder volume, then 9 days of full
//   sets with no shoulder increases;
// - the shoulder progression rule: a shoulder drill (`shoulder: 'rehab'`)
//   adds weight only after 2 sessions in a row at the top of its range, and no
//   upper-body exercise adds weight within 3 days of a shoulder flag (front
//   pinch, night pain, or a morning score of 4+);
// - weekly targets and progress (sessions, bike minutes, ruck, daily habits)
//   from the sessions and the daily log;
// - weekly hard sets per muscle group, done and planned.
//
// Daily log: { 'YYYY-MM-DD': { min, walk, shoulder, back, pinch, night, bike,
// intervals, ruck, pack, note } } — `min` is the daily shoulder minimum (wall
// isometrics + cross-body stretch), `walk` the post-meal walk, shoulder/back
// the morning scores 0–10, bike/ruck minutes, pack in the program unit.

import { weekStart, WEEK, DAY, isFinished, lastPerformance, performedSets, programList, targetSets, LIFT_DAYS } from './logic.js';

// ---------- dates ----------
const pad = (n) => String(n).padStart(2, '0');
/** Local calendar date 'YYYY-MM-DD'. */
export function dateKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** Local midnight `days` days after `ms`'s midnight (DST-safe). */
export function addDays(ms, days) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.getTime();
}
/** The 7 date keys of the week starting at `from` (a local Monday). */
export const weekDates = (from) => Array.from({ length: 7 }, (_, i) => dateKey(addDays(from, i)));

// ---------- Phase 1 ----------
export const PHASE1_ID = 'phase1-2026-11';

export const PHASE1 = {
  id: PHASE1_ID,
  name: 'Phase 1 · Calm & capacity',
  defaultStart: new Date(2026, 10, 30).getTime(), // Mon Nov 30 2026
  weeks: [
    {
      n: 1, title: 'Find your weights', sets: 'cap2', progression: false, rir: '3+ on everything',
      shoulder: 'Wall isometrics 5 × 30 s at 30–50% effort · lateral raises Mon/Fri, deliberately too easy',
      bike: { sessions: 2, min: 30 }, saturday: { min: 60, pack: 0, text: 'Walk 60 min, no pack' },
      notes: ['Every exercise 2 sets (Copenhagens stay at 3)', 'Pick weights that leave 3+ reps in the tank'],
    },
    {
      n: 2, title: 'Full sets', sets: 'full', progression: false, rir: '2–3',
      shoulder: 'Same lateral-raise weight, now full sets',
      bike: { sessions: 2, min: 35 }, saturday: { min: 75, pack: 0, text: 'Walk 75 min, no pack' },
      notes: ['All sets, RIR 2–3', 'Weights stay where week 1 left them'],
    },
    {
      n: 3, title: 'Progression starts', sets: 'full', progression: true,
      shoulder: 'Isometrics up to 5 × 45 s (this week’s one shoulder change)',
      bike: { sessions: 2, min: 40, extra: 20, extraText: '+ 20 min after Friday' },
      saturday: { min: 70, pack: 10, text: 'Ruck 60–75 min, 10 lb, hip belt on' },
      notes: ['Top of the range on every set → the app adds weight', 'Shoulder drills need 2 clean sessions in a row'],
    },
    {
      n: 4, title: 'Third lateral-raise day', sets: 'full', progression: true,
      shoulder: 'Thursday Armor gets 2 sets of lateral raises (the only shoulder change)',
      bike: { sessions: 2, min: 40, extra: 20, extraText: '+ 20 min after Friday' },
      saturday: { min: 75, pack: 12, text: 'Ruck 75 min, +2–5 lb if your back was fine the morning after last week' },
      notes: ['Holidays: switch to Home on the start screen as needed', 'DEXA and labs around now: send a check-in with the results'],
    },
    {
      n: 5, title: 'Intervals', sets: 'full', progression: true, intervals: true,
      shoulder: 'Pick ONE: isometrics at 50–70% effort, or lateral raises to 75–80°',
      bike: { sessions: 2, min: 40, extra: 20, extraText: '+ 20 min after Friday' },
      saturday: { min: 75, pack: 15, text: 'Ruck 75 min, +2–5 lb' },
      notes: ['Thursday’s bike: 10 min easy, 6 × (1 min at RPE 7 / 2 min easy), 10 min easy'],
    },
    {
      n: 6, title: 'Deload and tests', sets: 'deload', progression: false, rir: '3–4',
      shoulder: 'Hold everything',
      bike: { sessions: 2, min: 30 }, saturday: { min: 75, pack: 15, text: 'Test: ruck 75 min with 15–20 lb' },
      notes: ['One set less per exercise, same weights (automatic)', 'Run the tests Fri/Sat and tick them below', 'Then send a check-in for Phase 2'],
    },
  ],
  // After week 6, until Phase 2 ships: week 5's rules, no deload.
  holding: {
    title: 'Phase 1 done: holding', sets: 'full', progression: true,
    shoulder: 'One shoulder change per week, at most',
    bike: { sessions: 2, min: 40, extra: 20, extraText: '+ 20 min after Friday' },
    saturday: { min: 75, pack: 15, text: 'Ruck 75 min' },
    notes: ['Send a check-in: Phase 2 needs the test results'],
  },
  // Pass all to move to Phase 2.
  tests: [
    { id: 'flare_free', text: '2+ weeks with no flare and no night pain' },
    { id: 'lateral', text: 'Cable lateral raise 3 × 20 to ~80°, no next-morning pinch' },
    { id: 'horiz_abd', text: 'Side-lying horizontal abduction, straight arm, 1–2 lb, 3 × 12, no pinch' },
    { id: 'push_up', text: 'Incline push-up plus 3 × 15 with the bar at about hip height' },
    { id: 'pulldown', text: 'Lat pulldown 3 × 12 at half your bodyweight or more' },
    { id: 'side_plank', text: 'Side plank on the right elbow, 30 s, no symptoms' },
    { id: 'bike', text: '45 min zone 2 bike feels easy' },
    { id: 'ruck', text: 'Ruck 75 min with 15–20 lb, back fine the next morning' },
  ],
  // Weekly hard sets per muscle group at full sets (weeks 2–5), [min, max].
  volume: {
    quads: [10, 14], hamstrings: [8, 10], glutes: [12, 18], adductors: [4, 8], calves: [6, 8],
    back: [10, 12], chest: [6, 10], triceps: [3, 6], biceps: [3, 6],
    side_delt: [6, 12], post_cuff: [8, 12], serratus: [2, 6], core: [18, 28],
  },
};

export const PLANS = { [PHASE1_ID]: PHASE1 };
export const MUSCLE_LABELS = {
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', adductors: 'Adductors', calves: 'Calves',
  back: 'Back / lats', chest: 'Chest / pressing', triceps: 'Triceps', biceps: 'Biceps',
  side_delt: 'Side delt', post_cuff: 'Posterior cuff', serratus: 'Serratus', core: 'Core',
};

/** The plan a program follows, or null. */
export const planFor = (program) => PLANS[program?.plan] || null;

/** Bike minutes a week asks for. */
export const bikeTarget = (info) => (info?.bike ? info.bike.sessions * info.bike.min + (info.bike.extra || 0) : 0);

/**
 * Where `now` falls in the plan. Before the start counts as week 1. Returns
 * { n, of, info, from, to, over } — from/to are the week's local Monday 00:00
 * and next Monday 00:00; over means past the last week (info = plan.holding).
 */
export function planWeek(plan, start, now = Date.now()) {
  if (!plan || start == null) return null;
  const n = Math.max(1, Math.round((weekStart(now) - weekStart(start)) / WEEK) + 1);
  const of = plan.weeks.length;
  const over = n > of;
  const info = over ? { ...plan.holding, n } : plan.weeks[n - 1];
  const from = addDays(weekStart(start), 7 * (n - 1));
  return { n, of, info, from, to: addDays(from, 7), over };
}

/** Plan start (local Monday) moved by `weeks` (negative = repeat a week). */
export const shiftStart = (start, weeks) => addDays(weekStart(start), 7 * weeks);

/** Armor 1 for the first Armor of the week, Armor 2 for the second (then alternating). */
export function armorVariant(sessions, now = Date.now()) {
  const from = weekStart(now);
  const done = sessions.filter((s) => isFinished(s) && s.day === 'armor' && s.startedAt >= from && s.startedAt <= now);
  return done.length % 2 === 0 ? 'armor1' : 'armor2';
}

/** Flare protocol state: 'cut' days 1–5, 'rebuild' days 6–14, then null. */
export function flareState(flare, now = Date.now()) {
  if (!flare?.startedAt) return null;
  const day = Math.floor((now - flare.startedAt) / DAY);
  if (day < 0) return null;
  if (day < 5) return { phase: 'cut', day: day + 1, until: flare.startedAt + 5 * DAY };
  if (day < 14) return { phase: 'rebuild', day: day + 1, until: flare.startedAt + 14 * DAY };
  return null;
}

/**
 * The session's exercises for this week: Armor variant and `fromWeek` filter,
 * week 1's 2-set cap, the flare cut (half the sets of shoulder exercises).
 * ctx: { day, n, info, variant, flare: 'cut' | 'rebuild' | null }.
 */
export function prescribe(list, ctx) {
  const { n = 1, info, variant, flare } = ctx;
  return list
    .filter((ex) => (!ex.only || ex.only === variant) && (!ex.fromWeek || n >= ex.fromWeek))
    .map((ex) => {
      let sets = ex.sets;
      if (info?.sets === 'cap2' && !ex.fixedSets) sets = Math.min(sets, 2);
      if (flare === 'cut' && ex.shoulder && !ex.fixedSets) sets = Math.ceil(sets / 2);
      return sets === ex.sets ? ex : { ...ex, sets };
    });
}

// ---------- shoulder signals ----------
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** A shoulder flag in the last 3 days (today and the 2 before): its date, else null. */
export function shoulderFlag(daily, now = Date.now()) {
  for (let i = 0; i < 3; i++) {
    const k = dateKey(addDays(now, -i));
    const d = daily?.[k];
    if (d && (d.pinch || d.night || (num(d.shoulder) ?? 0) >= 4)) return k;
  }
  return null;
}

/**
 * Suggest the flare protocol: today's morning shoulder score is 5+, or 2+
 * above the median of the previous 7 days (3+ logged), or night pain.
 */
export function suggestFlare(daily, now = Date.now()) {
  const today = daily?.[dateKey(now)];
  if (!today) return false;
  if (today.night) return true;
  const score = num(today.shoulder);
  if (score == null) return false;
  if (score >= 5) return true;
  const prior = [];
  for (let i = 1; i <= 7; i++) {
    const v = num(daily[dateKey(addDays(now, -i))]?.shoulder);
    if (v != null) prior.push(v);
  }
  return prior.length >= 3 && score >= median(prior) + 2;
}

const hitTop = (perf, ex) => !!perf && perf.sets.length >= ex.sets && perf.sets.every((s) => s.reps >= ex.repMax);

/**
 * Why the weight should stay put, or null. ctx: { sessions, daily, week,
 * flare (flareState), now, before, excludeId, units }.
 */
export function progressionHold(ex, ctx) {
  const { sessions, daily, week, flare, now = Date.now(), before, excludeId, units } = ctx;
  if (week && !week.info.progression && week.n < 3) return `Week ${week.n}: weights stay put, progression starts in week 3`;
  if (!ex.shoulder) return null;
  if (flare) return 'Flare protocol: hold the weight';
  const flag = shoulderFlag(daily, now);
  if (flag) return `Shoulder flag on ${flag}: hold for 3 days`;
  if (ex.shoulder === 'rehab') {
    const opts = { skipDeload: true, units, excludeId };
    const last = lastPerformance(ex.id, sessions, { ...opts, before });
    const prev = last && lastPerformance(ex.id, sessions, { ...opts, before: last.date });
    if (hitTop(last, ex) && !hitTop(prev, ex)) return 'Shoulder drill: needs 2 sessions in a row at the top of the range';
  }
  return null;
}

// ---------- weekly progress ----------
const inWeek = (s, wk) => isFinished(s) && s.startedAt >= wk.from && s.startedAt < wk.to;

/**
 * This week's targets and what's done. Returns { lifts, armor, bike, bikeTarget,
 * intervals, ruck, pack, minDays, walkDays, logged, flags }.
 */
export function weekProgress(wk, sessions, daily) {
  const list = sessions.filter((s) => inWeek(s, wk));
  const days = weekDates(wk.from).map((k) => daily?.[k]).filter(Boolean);
  const sum = (f) => days.reduce((n, d) => n + (num(d[f]) || 0), 0);
  const longest = days.reduce((best, d) => ((num(d.ruck) || 0) > (num(best?.ruck) || 0) ? d : best), null);
  return {
    lifts: new Set(list.filter((s) => LIFT_DAYS.includes(s.day)).map((s) => s.day)).size,
    armor: list.filter((s) => s.day === 'armor').length,
    bike: sum('bike'),
    bikeTarget: bikeTarget(wk.info),
    intervals: days.some((d) => d.intervals),
    ruck: num(longest?.ruck) || 0,
    pack: num(longest?.pack) || 0,
    minDays: days.filter((d) => d.min).length,
    walkDays: days.filter((d) => d.walk).length,
    logged: days.length,
    flags: days.filter((d) => d.pinch || d.night || (num(d.shoulder) ?? 0) >= 4).length,
  };
}

// ---------- volume ----------
const addSets = (out, muscles, n) => { for (const m of muscles || []) out[m] = (out[m] || 0) + n; };

/** Performed sets per muscle group in finished sessions with from <= start < to. */
export function volumeDone(sessions, from, to) {
  const out = {};
  for (const s of sessions) {
    if (!isFinished(s) || s.startedAt < from || s.startedAt >= to) continue;
    for (const e of s.entries) addSets(out, e.target?.muscles, performedSets(e).length);
  }
  return out;
}

/** Planned weekly sets per muscle group: Mon/Wed/Fri plus both Armor variants, for week n. */
export function volumePlanned(program, location, week) {
  const out = {};
  const ctx = { n: week.n, info: week.info };
  const deload = week.info.sets === 'deload';
  const add = (list) => { for (const ex of list) addSets(out, ex.muscles, targetSets(ex, deload)); };
  for (const day of LIFT_DAYS) add(prescribe(programList(program, day, location), { ...ctx, day }));
  for (const variant of ['armor1', 'armor2']) add(prescribe(programList(program, 'armor', location), { ...ctx, day: 'armor', variant }));
  return out;
}

// ---------- weekly sets per major muscle group (home screen) ----------

/**
 * Major groups for the weekly set count: [key, label, the exercise `muscles`
 * tags that count toward it]. An exercise counts once per group, so a drill
 * tagged side delt + posterior cuff is one set of Shoulders. Minor groups show
 * only when the week has sets for them.
 */
export const MUSCLE_GROUPS = [
  ['quads', 'Quads', ['quads']],
  ['hamstrings', 'Hamstrings', ['hamstrings']],
  ['glutes', 'Glutes', ['glutes']],
  ['calves', 'Calves', ['calves']],
  ['back', 'Back', ['back']],
  ['chest', 'Chest', ['chest']],
  ['shoulders', 'Shoulders', ['side_delt', 'post_cuff', 'serratus']],
  ['biceps', 'Biceps', ['biceps']],
  ['triceps', 'Triceps', ['triceps']],
  ['core', 'Core', ['core']],
  ['adductors', 'Adductors', ['adductors'], { minor: true }],
];
// Muscles by exercise name, first match wins: for exercises stored without tags
// (programs before Phase 1, and ones added by hand before the muscle checkboxes).
const NAME_MUSCLES = [
  [/stretch|mobility/, []],
  [/calf|calves/, ['calves']],
  [/\ber\b|external rot|cuff|horizontal abduction|shoulder superset|reverse (pec|fly)|rear delt|pull.?apart|face pull|bottoms.?up/, ['post_cuff']],
  [/copenhagen|adduct/, ['adductors']],
  [/abduct|hip thrust|bridge/, ['glutes']],
  [/split squat|lunge|step.?up/, ['quads', 'glutes']],
  [/rdl|deadlift|hinge|good ?morning/, ['hamstrings', 'glutes']],
  [/leg curl|hamstring/, ['hamstrings']],
  [/squat|leg press|leg ext/, ['quads']],
  [/wall slide|serratus/, ['serratus']],
  [/(lateral|side) raise|upright row/, ['side_delt']],
  [/push.?down|tri(cep)?s? ext|triceps|skull/, ['triceps']],
  [/(shoulder|overhead|military) press/, ['side_delt', 'triceps']],
  [/pallof|carry|dead.?bug|bird.?dog|plank|crunch|sit.?up|body saw|hollow|pilates|roll.?(back|up)|ab wheel/, ['core']],
  [/push.?up/, ['chest']],
  [/press\b/, ['chest', 'triceps']],
  [/fly|pec deck/, ['chest']],
  [/\brows?\b|pull.?down|pull.?up|chin.?up|dead hang/, ['back']],
  [/curl/, ['biceps']],
];
/** An exercise's muscles: its own tags (an empty list is a choice), else by name. */
export function musclesOf(ex) {
  if (Array.isArray(ex?.muscles)) return ex.muscles;
  const name = String(ex?.name || '').toLowerCase();
  return [...(NAME_MUSCLES.find(([re]) => re.test(name))?.[1] || [])];
}

/** Labels of the weekly-set groups an exercise counts toward. */
export const muscleGroupLabels = (ex) => {
  const keys = groupsOf(musclesOf(ex));
  return MUSCLE_GROUPS.filter(([k]) => keys.includes(k)).map(([, label]) => label);
};

const groupsOf = (muscles) => MUSCLE_GROUPS.filter(([, , tags]) => (muscles || []).some((m) => tags.includes(m))).map(([k]) => k);

/**
 * This week's (Mon–Sun) working sets per major muscle group.
 * - planned: the program as it is now: `lists` maps each lifting day to the
 *   exercises a session of it gets (after the flare rules); a deload week
 *   counts one set less per exercise, as sessions do.
 * - done: performed sets in finished sessions started this week. An exercise's
 *   muscles come from `lookup(id)` (the current program, so retagging an
 *   exercise recounts its past sets) or else from what the session stored.
 * Exercises with no muscles are listed in `untagged` rather than dropped silently.
 * Returns { rows: [{ key, label, planned, done, exercises: [{ id, name, planned, done }] }],
 * untagged: [names], from, to }; `exercises` are the ones counted in that group.
 */
export function weeklySets({ lists, sessions = [], lookup = () => null, now = Date.now(), deload = false }) {
  const from = weekStart(now);
  const to = from + WEEK;
  const planned = {};
  const done = {};
  const untagged = new Set();
  const counted = {}; // group -> Map(exercise id -> its share)
  const add = (kind, muscles, n, id, name) => {
    const out = kind === 'planned' ? planned : done;
    const gs = groupsOf(muscles);
    if (!gs.length) { if (n > 0) untagged.add(name); return; }
    if (!n) return;
    for (const g of gs) {
      out[g] = (out[g] || 0) + n;
      const list = (counted[g] ||= new Map());
      if (!list.has(id)) list.set(id, { id, name, planned: 0, done: 0 });
      list.get(id)[kind] += n;
    }
  };
  for (const day of LIFT_DAYS) {
    for (const ex of lists[day] || []) add('planned', musclesOf(ex), targetSets(ex, deload), ex.id, ex.name);
  }
  for (const s of sessions) {
    if (!isFinished(s) || s.startedAt < from || s.startedAt >= to) continue;
    for (const e of s.entries) {
      const def = lookup(e.exerciseId);
      const muscles = def?.muscles?.length ? def.muscles : musclesOf({ name: e.name, muscles: e.target?.muscles });
      add('done', muscles, performedSets(e).length, e.exerciseId, def?.name || e.name || e.exerciseId);
    }
  }
  const rows = MUSCLE_GROUPS
    .filter(([k, , , o]) => !o?.minor || planned[k] || done[k])
    .map(([key, label]) => ({ key, label, planned: planned[key] || 0, done: done[key] || 0, exercises: [...(counted[key]?.values() || [])] }));
  return { rows, untagged: [...untagged], from, to };
}
