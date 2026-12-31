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
  front_delt: 'Front delt', side_delt: 'Side delt', rear_delt: 'Rear delt', post_cuff: 'Rotator cuff', serratus: 'Serratus', core: 'Core',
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
 * Muscle groups for the weekly set count: [muscle tag, label]. A hard set counts
 * 1 for each of an exercise's main muscles (`muscles`) and ½ for each helper
 * (`helpers`). Rehab and stability work is tracked in its own list instead:
 * exercises marked `stability` (hangs, carries) count toward no muscle, and the
 * cuff and serratus have no muscle row. Minor groups show only when used.
 */
export const MUSCLE_GROUPS = [
  ['quads', 'Quads'],
  ['hamstrings', 'Hamstrings'],
  ['glutes', 'Glutes'],
  ['calves', 'Calves'],
  ['back', 'Back'],
  ['chest', 'Chest'],
  ['front_delt', 'Front delts'],
  ['side_delt', 'Side delts'],
  ['rear_delt', 'Rear delts'],
  ['biceps', 'Biceps'],
  ['triceps', 'Triceps'],
  ['core', 'Core'],
  ['adductors', 'Adductors', { minor: true }],
];
const REHAB_MUSCLES = ['post_cuff', 'serratus'];
export const HELPER_CREDIT = 0.5;

// Tags by exercise name, first match wins: [name, main, helpers, stability].
// For exercises stored without helpers: every program before Jan 2027, and ones
// added by hand before then.
const NAME_TAGS = [
  [/stretch|mobility/, []],
  [/calf|calves/, ['calves']],
  [/\brow\b.*(\ber\b|external rot)/, ['post_cuff'], ['back', 'rear_delt']],
  [/reverse (pec|fly)|rear delt|pull.?apart|face pull/, ['rear_delt'], ['post_cuff']],
  [/bottoms.?up/, ['post_cuff'], [], true],
  [/\ber\b|external rot|cuff|horizontal abduction|shoulder superset/, ['post_cuff']],
  [/copenhagen|adduct/, ['adductors']],
  [/abduct/, ['glutes']],
  [/hip thrust|bridge/, ['glutes'], ['hamstrings']],
  [/split squat|lunge|step.?up/, ['quads', 'glutes']],
  [/rdl|deadlift|hinge|good ?morning/, ['hamstrings', 'glutes']],
  [/leg curl|hamstring/, ['hamstrings']],
  [/leg ext/, ['quads']],
  [/squat|leg press/, ['quads'], ['glutes']],
  [/wall slide|serratus/, ['serratus']],
  [/front raise/, ['front_delt']],
  [/(lateral|side) raise|upright row/, ['side_delt']],
  [/push.?down|tri(cep)?s? ext|triceps|skull/, ['triceps']],
  [/landmine.*press/, ['front_delt'], ['chest', 'triceps']],
  [/(shoulder|overhead|military) press/, ['front_delt'], ['side_delt', 'triceps']],
  [/carry/, ['core'], [], true],
  [/dead.?hang/, ['back'], [], true],
  [/pallof|dead.?bug|bird.?dog|plank|crunch|sit.?up|body saw|hollow|pilates|roll.?(back|up)|ab wheel/, ['core']],
  [/push.?up|press\b/, ['chest'], ['triceps', 'front_delt']],
  [/fly|pec deck/, ['chest']],
  [/\brows?\b/, ['back'], ['biceps', 'rear_delt']],
  [/pull.?down|pull.?up|chin.?up/, ['back'], ['biceps']],
  [/curl/, ['biceps']],
];
function tagsByName(ex) {
  // The id keeps the original name, for exercises that were renamed.
  for (const text of [ex?.name, String(ex?.id || '').replaceAll('_', ' ')]) {
    const hit = NAME_TAGS.find(([re]) => re.test(String(text || '').toLowerCase()));
    if (hit) return { muscles: [...hit[1]], helpers: [...(hit[2] || [])], stability: !!hit[3] };
  }
  return { muscles: [], helpers: [], stability: false };
}

/**
 * What an exercise's sets count toward: { muscles, helpers, stability }.
 * Its own tags win once it has `helpers`. Older exercises have only `muscles`
 * (every tag at full credit): the usual tags are replaced by the ones for its
 * name, a custom choice stays as the main muscles, and an empty list stays empty.
 */
export function tagsOf(ex) {
  if (Array.isArray(ex?.helpers)) return { muscles: ex.muscles || [], helpers: ex.helpers, stability: !!ex.stability };
  const byName = tagsByName(ex);
  if (!Array.isArray(ex?.muscles)) return byName;
  if (!ex.muscles.length) return { muscles: [], helpers: [], stability: false };
  if (ex.muscles.every((m) => byName.muscles.includes(m) || byName.helpers.includes(m))) return byName;
  return { muscles: ex.muscles, helpers: byName.helpers.filter((m) => !ex.muscles.includes(m)), stability: byName.stability };
}
/** The exercise with its tags written out. */
export function withTags(ex, tags = tagsOf(ex)) {
  const { stability, ...out } = { ...ex, muscles: [...tags.muscles], helpers: [...tags.helpers] };
  return tags.stability ? { ...out, stability: true } : out;
}
/** Main muscles only. */
export const musclesOf = (ex) => tagsOf(ex).muscles;

/** Sets credited per muscle group for one set, and whether it's rehab/stability work. */
function creditOf(ex) {
  const { muscles, helpers, stability } = tagsOf(ex);
  const rehab = stability || muscles.some((m) => REHAB_MUSCLES.includes(m));
  const credit = {};
  if (!stability) {
    for (const [k] of MUSCLE_GROUPS) {
      if (muscles.includes(k)) credit[k] = 1;
      else if (helpers.includes(k)) credit[k] = HELPER_CREDIT;
    }
  }
  return { credit, rehab };
}

/** What an exercise counts toward, as labels: 'Back', 'Biceps ½', 'Rehab & stability'. */
export function countsToward(ex) {
  const { credit, rehab } = creditOf(ex);
  const out = MUSCLE_GROUPS.filter(([k]) => credit[k]).sort((a, b) => credit[b[0]] - credit[a[0]])
    .map(([k, label]) => (credit[k] < 1 ? `${label} ½` : label));
  return rehab ? ['Rehab & stability', ...out] : out;
}

/**
 * This week's (Mon–Sun) sets per muscle group.
 * - planned: the program as it is now: `lists` maps each lifting day to the
 *   exercises a session of it gets (after the flare rules); a deload week
 *   counts one set less per exercise, as sessions do.
 * - done: performed sets in finished sessions started this week. An exercise's
 *   tags come from `lookup(id)` (the current program, so retagging an exercise
 *   recounts its past sets) or else from what the session stored.
 * Exercises with no muscles are listed in `untagged` rather than dropped silently.
 * Returns { rows: [{ key, label, planned, done, exercises: [{ id, name, credit, planned, done }] }],
 * rehab: the same shape in plain sets, untagged: [names], from, to }.
 */
export function weeklySets({ lists, sessions = [], lookup = () => null, now = Date.now(), deload = false }) {
  const from = weekStart(now);
  const to = from + WEEK;
  const untagged = new Set();
  const groups = Object.fromEntries([...MUSCLE_GROUPS.map(([k]) => k), 'rehab'].map((k) => [k, { planned: 0, done: 0, exercises: new Map() }]));
  const add = (kind, ex, n) => {
    if (!n) return;
    const { credit, rehab } = creditOf(ex);
    const shares = [...Object.entries(credit), ...(rehab ? [['rehab', 1]] : [])];
    if (!shares.length) untagged.add(ex.name);
    for (const [k, share] of shares) {
      const g = groups[k];
      g[kind] += n * share;
      if (!g.exercises.has(ex.id)) g.exercises.set(ex.id, { id: ex.id, name: ex.name, credit: share, planned: 0, done: 0 });
      g.exercises.get(ex.id)[kind] += n * share;
    }
  };
  for (const day of LIFT_DAYS) {
    for (const ex of lists[day] || []) add('planned', ex, targetSets(ex, deload));
  }
  for (const s of sessions) {
    if (!isFinished(s) || s.startedAt < from || s.startedAt >= to) continue;
    for (const e of s.entries) {
      const def = lookup(e.exerciseId);
      let ex = def;
      if (!def?.muscles?.length && !def?.helpers?.length) {
        ex = { ...e.target };
        // Blank tags stored before exercises had any aren't a choice: go by name.
        if (!ex.muscles?.length && !ex.helpers) delete ex.muscles;
      }
      add('done', { ...ex, id: e.exerciseId, name: def?.name || e.name || e.exerciseId }, performedSets(e).length);
    }
  }
  const out = (key, label) => ({ key, label, ...groups[key], exercises: [...groups[key].exercises.values()] });
  const rows = MUSCLE_GROUPS
    .filter(([k, , o]) => !o?.minor || groups[k].planned || groups[k].done)
    .map(([key, label]) => out(key, label));
  return { rows, rehab: out('rehab', 'Rehab & stability'), untagged: [...untagged], from, to };
}
