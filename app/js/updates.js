// One-time program updates, applied on launch to the program stored on the
// device. Each is idempotent: running it on an already-updated program changes
// nothing. `undo: false` means the home-screen notice offers no Undo (the
// previous program can't run in the current app).
//
// The earlier A/B updates (arms-shoulders-2026-10, home-workouts-2026-10) were
// superseded by the 3-day redesign, which replaces the whole program.
//
// The Oct 2026 updates build on the paired program (programs/paired-2026-10.js).
// The straight-sets update replaces it with the straight-sets program
// (programs/straight-sets-2026-11.js); Phase 1 replaces that with the current
// seed. An update with `archive` saves the program it replaces under Saved
// programs, with those day notes, so it can be restored.
import { convertProgramUnits, convertIncrement, isDayProgram, allProgramExercises, updateEverywhere, programList, withProgramList, SLOT_KEYS, SLOTS, dayLabel, renamePushUp } from './logic.js';
import { musclesOf } from './plan.js';
import { PAIRED_PROGRAM as PAIRED, PAIRED_NOTES } from './programs/paired-2026-10.js';
import { STRAIGHT_PROGRAM, STRAIGHT_NOTES } from './programs/straight-sets-2026-11.js';
import { SEED_PROGRAM, DAY_NOTES as PHASE_NOTES } from './programs/phase1-2026-11.js';
import { MWF_PROGRAM, MWF_ID, MWF_NOTES } from './programs/full-body-mwf-2026-12.js';
import { SEED_PROGRAM as PT_PROGRAM, PROGRAM_ID as PT_ID, SUITCASE, SINGLE_ARM_ROW, PRESS } from './seed.js';

/** 3-day full body + Armor (Oct 2026): replaces an A/B program, gym and home. */
export function fullBodyUpdate(program) {
  if (isDayProgram(program)) return { program, changes: [] };
  const unit = program.unit || 'lb';
  const fresh = convertProgramUnits({ ...structuredClone(PAIRED), unit: 'lb' }, 'lb', unit);
  return {
    program: fresh,
    changes: [
      'Gym and Home are now full body Mon / Wed / Fri, plus Armor (core, hips, right shoulder) on Tue and Thu',
      'Exercises come in pairs (A1, A2): alternate their sets; the rest timer shows what’s next',
      'New: kickstand RDL, floor glute bridge, row to ER at 90/90, single-arm pulldown, reverse pec deck, body saw, Copenhagen plank, bird dog, suitcase carry, supine DB fly (PT), hip mobility',
      'Holds log seconds, carries log meters, incline push-ups log the bar notch',
      'Exercises you’ve done before keep their history',
    ],
  };
}

const STRAIGHT_ARM_CUE = 'Side-lying, straight arm: ER → horizontal abduction → flexion · progress reps, then weight';
const OLD_CUFF_CUE = 'Side-lying ER → horizontal abduction (elbow bent 90°, only to body line) → flexion · progress lever, then weight';

/**
 * Right-shoulder superset cue (Oct 2026): straight-arm horizontal abduction is
 * fine side-lying, where the back of the shoulder carries the load. Only a cue
 * still at the old default changes, so the user's own edit is kept.
 */
export function cuffCueUpdate(program) {
  const ex = allProgramExercises(program).find((x) => x.id === 'side_lying_cuff_supersets');
  if (!ex || ex.cue !== OLD_CUFF_CUE) return { program, changes: [] };
  const cue = STRAIGHT_ARM_CUE; // cuffDoseUpdate takes it from here to the current cue
  return {
    program: updateEverywhere(program, ex.id, { ...ex, cue }),
    changes: [`${ex.name}: straight arm side-lying (new cue: “${cue}”)`],
  };
}

const CUFF_ID = 'side_lying_cuff_supersets';
// Armor as the 3-day update first shipped it.
const OLD_ARMOR = ['copenhagen_plank', 'bird_dog', 'side_plank', 'dead_bug', 'side_lying_cuff_supersets', 'suitcase_carry',
  'push_up_plus', 'db_lateral_raise', 'adductor_rock_back', 'hip_flexor_stretch'];
// Wednesday's row to ER moves to Armor; a light rear-delt drill takes its place.
const WED_SWAP = { gym: ['cable_row_er', 'reverse_pec_deck'], home: ['band_row_er', 'band_pull_apart'] };

/**
 * Shoulder control work on Armor (Oct 2026): light shoulder drills build
 * centering, not muscle, so they live on Armor. Supine DB fly (PT) and row to
 * ER replace push-up plus and the light lateral raise; Wednesday gets a light
 * reverse pec deck (band pull-apart at home). Lifting days start with the
 * shoulder superset as an easy primer, so control work is daily. Only days
 * still in their shipped form change; exercises the user already has keep
 * their name, cue and load.
 */
export function controlWorkUpdate(program) {
  const unit = program.unit || 'lb';
  const fromSeed = (ex) => ({ ...ex, increment: convertIncrement(ex.increment, 'lb', unit) });
  let p = program;
  const changes = [];
  for (const loc of ['gym', 'home']) {
    const label = loc === 'home' ? 'Home ' : '';
    // Daily control work: the shoulder superset as an easy primer on lifting days.
    const primed = [];
    for (const day of ['mon', 'wed', 'fri']) {
      const list = programList(p, day, loc);
      if (list.some((x) => x.id === CUFF_ID)) continue;
      const mine = allProgramExercises(p).find((x) => x.id === CUFF_ID)
        || fromSeed(programList(PAIRED, 'armor', loc).find((x) => x.id === CUFF_ID));
      const primer = { ...mine, sets: 2, repMin: 10, repMax: 12, restSec: 30 };
      delete primer.group;
      p = withProgramList(p, day, loc, [primer, ...list]);
      primed.push(day.charAt(0).toUpperCase() + day.slice(1));
    }
    if (primed.length) changes.push(`${label}${primed.join(', ')}: right-shoulder superset as an easy primer at the start (2 sets)`);
    const armor = programList(p, 'armor', loc);
    if (armor.map((x) => x.id).join() === OLD_ARMOR.join()) {
      const next = programList(PAIRED, 'armor', loc).map((ex) => {
        const mine = armor.find((x) => x.id === ex.id);
        return mine ? { ...mine, ...Object.fromEntries(SLOT_KEYS.map((k) => [k, ex[k]])) } : fromSeed(ex);
      });
      p = withProgramList(p, 'armor', loc, next);
      changes.push(`${label}Armor: supine DB fly (PT) and row to ER at 90/90 replace push-up plus and the light lateral raise`);
    }
    const [from, to] = WED_SWAP[loc];
    const wed = programList(p, 'wed', loc);
    const i = wed.findIndex((x) => x.id === from);
    if (i >= 0 && !wed.some((x) => x.id === to)) {
      const seedEx = programList(PAIRED, 'wed', loc).find((x) => x.id === to);
      const next = [...wed];
      next[i] = { ...fromSeed(seedEx), group: wed[i].group };
      p = withProgramList(p, 'wed', loc, next);
      changes.push(`${label}Wed: ${seedEx.name} (light) replaces ${wed[i].name}, which moves to Armor`);
    }
  }
  return { program: p, changes };
}

// Mon/Wed/Fri as the control-work update left them.
const SHIPPED_DAYS = {
  gym: {
    mon: ['side_lying_cuff_supersets', 'hack_squat', 'pallof', 'incline_press', 'cs_row', 'leg_curl', 'db_lateral_raise', 'biceps_curl', 'tri_pushdown'],
    wed: ['side_lying_cuff_supersets', 'kickstand_rdl', 'lat_pull_down', 'leg_press', 'push_up', 'glut_bridge', 'reverse_pec_deck', 'hammer_curl', 'cable_tri_ext'],
    fri: ['side_lying_cuff_supersets', 'hack_squat', 'pallof', 'single_arm_pulldown', 'chest_press', 'leg_ext', 'leg_curl', 'db_lateral_raise', 'tri_pushdown', 'preacher_machine', 'body_saw'],
  },
  home: {
    mon: ['side_lying_cuff_supersets', 'goblet_squat', 'band_pallof', 'incline_db_press', 'db_chest_supported_row', 'band_leg_curl', 'db_lateral_raise', 'standing_bicep_curl', 'band_pushdown'],
    wed: ['side_lying_cuff_supersets', 'kickstand_rdl', 'band_lat_pulldown', 'step_back_lunge', 'push_up', 'glut_bridge', 'band_pull_apart', 'hammer_curl', 'band_pushdown'],
    fri: ['side_lying_cuff_supersets', 'goblet_squat', 'band_pallof', 'band_lat_pulldown', 'db_bench_press', 'band_leg_extension', 'band_leg_curl', 'db_lateral_raise', 'band_pushdown', 'concentration_curl', 'body_saw'],
  },
};
// Default cues this update rewrites (a cue the user edited is kept).
const OLD_CUES = { standing_bicep_curl: 'Elbows still at your sides', chest_press: 'Flat · neutral grip · stop handles at torso', preacher_machine: '' };
const PAIRING_CHANGES = {
  gym: [
    'Mon/Fri: shoulder primer is A2 with hack squat (same room); Pallof moves to Monday with hammer curls, off Friday',
    'Mon: flat chest press machine replaces the low-incline press; Fri: half-kneeling landmine press replaces the chest press',
    'Curls and hammer curls every lifting day, 2 sets each: standing DB curl Mon/Wed, preacher Fri',
  ],
  home: [
    'Home Mon/Fri: shoulder primer is A2 with the goblet squat; band Pallof moves to Monday, off Friday',
    'Home Mon: DB bench press; Fri: incline DB press',
    'Home: curls and hammer curls every lifting day, 2 sets each',
  ],
};

/**
 * Pairing and curls (Oct 2026): the primer pairs with the first squat (the
 * hack squat is in a different room from the cables), flat machine press on
 * Monday and landmine press on Friday, and both curl types 3×/week. Days still
 * in their shipped form are replaced; exercises the user already has keep
 * their name, cue and load.
 */
export function pairingUpdate(program) {
  const unit = program.unit || 'lb';
  const existing = new Map(allProgramExercises(program).map((x) => [x.id, x]));
  let p = program;
  const changes = [];
  for (const loc of ['gym', 'home']) {
    let changed = false;
    for (const day of ['mon', 'wed', 'fri']) {
      if (programList(p, day, loc).map((x) => x.id).join() !== SHIPPED_DAYS[loc][day].join()) continue;
      const next = programList(PAIRED, day, loc).map((ex) => {
        const mine = existing.get(ex.id);
        if (!mine) return { ...ex, increment: convertIncrement(ex.increment, 'lb', unit) };
        const out = { ...mine };
        for (const k of SLOT_KEYS) { if (ex[k] === undefined) delete out[k]; else out[k] = ex[k]; }
        if (OLD_CUES[out.id] === out.cue) out.cue = ex.cue;
        return out;
      });
      p = withProgramList(p, day, loc, next);
      changed = true;
    }
    if (changed) changes.push(...PAIRING_CHANGES[loc]);
  }
  // keep a rewritten cue the same on every day the exercise appears
  for (const id of Object.keys(OLD_CUES)) {
    const ex = allProgramExercises(p).find((x) => x.id === id && x.cue !== OLD_CUES[id]);
    if (ex) p = updateEverywhere(p, id, ex);
  }
  return { program: p, changes };
}

/**
 * Supported dead bug (Oct 2026): the left adductor and hip flexor grip when the
 * legs hold 90-90, so Armor's dead bug becomes a two-week supported version
 * (legs on a bench, then hand-to-knee press). It takes the dead bug's place
 * and pair; the dead bug's history stays, ready to swap back in.
 */
export function supportedDeadBugUpdate(program) {
  let p = program;
  const changes = [];
  for (const loc of ['gym', 'home']) {
    const list = programList(p, 'armor', loc);
    const i = list.findIndex((x) => x.id === 'dead_bug');
    if (i < 0 || list.some((x) => x.id === 'supported_dead_bug')) continue;
    const seedEx = programList(PAIRED, 'armor', loc).find((x) => x.id === 'supported_dead_bug');
    const next = [...list];
    next[i] = { ...seedEx, group: list[i].group };
    p = withProgramList(p, 'armor', loc, next);
    changes.push(`${loc === 'home' ? 'Home ' : ''}Armor: supported dead bug replaces the dead bug for 2 weeks (wk 1 legs on a bench, wk 2 hand-to-knee press)`);
  }
  return { program: p, changes };
}

/**
 * Right-shoulder superset dose (Oct 2026): horizontal abduction and flexion
 * only, at 1 lb with pauses, since ER is easy and 2 lb straight-arm aches at the
 * front of the shoulder. Armor is the hard dose (3 × 8–15), primers stay easy
 * (2 × 8–10), and load goes up 0.5 lb at a time. Only a superset still at its
 * shipped cue changes, so the user's own edit is kept.
 */
export function cuffDoseUpdate(program) {
  const ex = allProgramExercises(program).find((x) => x.id === CUFF_ID);
  if (!ex || ex.cue !== STRAIGHT_ARM_CUE) return { program, changes: [] };
  const seedEx = allProgramExercises(PAIRED).find((x) => x.id === CUFF_ID);
  const unit = program.unit || 'lb';
  let p = updateEverywhere(program, CUFF_ID, { ...ex, cue: seedEx.cue, increment: convertIncrement(seedEx.increment, 'lb', unit) });
  for (const [loc, day] of SLOTS) {
    if (loc === 'home' && !p.home) continue;
    const list = programList(p, day, loc);
    const i = list.findIndex((x) => x.id === CUFF_ID);
    if (i < 0) continue;
    const [repMin, repMax] = day === 'armor' ? [8, 15] : [8, 10];
    const next = [...list];
    next[i] = { ...list[i], repMin, repMax };
    p = withProgramList(p, day, loc, next);
  }
  return {
    program: p,
    changes: [
      `${ex.name}: horizontal abduction and flexion only, 1 lb, 2-s pause up and 3-s down (ER is covered by the row to ER)`,
      'Armor is its hard dose (3 × 8–15); the lifting-day primer stays easy (2 × 8–10)',
      'Goal 3 × 15 with 3-s holds, then 1.5 lb: load goes up 0.5 lb at a time',
    ],
  };
}

const STRETCH_IDS = ['sleeper_stretch', 'cross_body_stretch'];

/**
 * Daily posterior capsule stretch (Oct 2026), right shoulder, alternating:
 * sleeper on lifting days, cross-body on Armor. It goes last, paired with a
 * lone finisher (the curl on Wed/Fri) or as its own last pair. Days that
 * already have either stretch are left alone.
 */
export function capsuleStretchUpdate(program) {
  let p = program;
  let changed = false;
  for (const [loc, day] of SLOTS) {
    if (loc === 'home' && !p.home) continue;
    const list = programList(p, day, loc);
    if (list.some((x) => STRETCH_IDS.includes(x.id))) continue;
    const seedEx = programList(PAIRED, day, loc).find((x) => STRETCH_IDS.includes(x.id));
    const ex = { ...seedEx };
    const next = [...list];
    const last = list.at(-1)?.group;
    if (!last) delete ex.group;
    else if (list.filter((x) => x.group === last).length === 1) {
      // the lone finisher gets a partner: its rest becomes a pair rest
      ex.group = last;
      const seedLast = programList(PAIRED, day, loc).find((x) => x.id === list.at(-1).id && x.group === last);
      if (seedLast) next[next.length - 1] = { ...list.at(-1), restSec: seedLast.restSec };
    } else ex.group = String.fromCharCode(last.charCodeAt(0) + 1);
    p = withProgramList(p, day, loc, [...next, ex]);
    changed = true;
  }
  if (!changed) return { program, changes: [] };
  return {
    program: p,
    changes: ['Daily posterior capsule stretch, last in the session: sleeper stretch Mon/Wed/Fri, cross-body stretch on Armor (Tue/Thu), 3 × 30 s'],
  };
}

// Armor as the capsule-stretch update left it.
const STRENGTH_ARMOR = ['copenhagen_plank', 'bird_dog', 'side_plank', 'supported_dead_bug', 'side_lying_cuff_supersets', 'suitcase_carry',
  'supine_db_fly', 'adductor_rock_back', '*row_er', 'hip_flexor_stretch', 'cross_body_stretch'];
const OLD_BIRD_DOG_CUE = '10-s hold each rep · brace, no sagging or hip rotation';

/**
 * Armor for recovery (Oct 2026): recovery, mobility and motor control, about
 * 50 min instead of 75. Copenhagen plank and suitcase carry come out, the
 * adductor rock-back stays in the opener only, bird dog and side plank drop to
 * 2 sets (bird dog 5-s holds), and rests shorten. Only an Armor still in its
 * shipped form changes; exercises the user already has keep their name, cue
 * and load.
 */
export function recoveryArmorUpdate(program) {
  let p = program;
  const changes = [];
  for (const loc of ['gym', 'home']) {
    if (loc === 'home' && !p.home) continue;
    const armor = programList(p, 'armor', loc);
    const shipped = armor.length === STRENGTH_ARMOR.length
      && armor.every((x, i) => (STRENGTH_ARMOR[i] === '*row_er' ? x.id.endsWith('row_er') : x.id === STRENGTH_ARMOR[i]));
    if (!shipped) continue;
    const next = programList(PAIRED, 'armor', loc).map((ex) => {
      const mine = armor.find((x) => x.id === ex.id);
      if (!mine) return ex;
      const out = { ...mine, ...Object.fromEntries(SLOT_KEYS.map((k) => [k, ex[k]])) };
      if (out.id === 'bird_dog' && out.cue === OLD_BIRD_DOG_CUE) out.cue = ex.cue;
      return out;
    });
    p = withProgramList(p, 'armor', loc, next);
    const out = armor.filter((x) => !next.some((y) => y.id === x.id)).map((x) => x.name);
    changes.push(`${loc === 'home' ? 'Home ' : ''}Armor: recovery, mobility and motor control, about 50 min. Out: ${out.join(', ')} (rock-back stays in the opener); bird dog 2 × 6 with 5-s holds, side plank 2 × 20–40 s, shorter rests`);
  }
  return { program: p, changes };
}

// Armor and Wednesday as the recovery-Armor update shipped them.
const RECOVERY_ARMOR = ['supported_dead_bug', 'bird_dog', 'side_lying_cuff_supersets', 'hip_flexor_stretch', 'supine_db_fly', 'side_plank', '*row_er', 'cross_body_stretch'];
const CARRYLESS_WED = {
  gym: ['side_lying_cuff_supersets', 'kickstand_rdl', 'lat_pull_down', 'leg_press', 'push_up', 'glut_bridge', 'reverse_pec_deck', 'hammer_curl', 'cable_tri_ext', 'standing_bicep_curl', 'sleeper_stretch'],
  home: ['side_lying_cuff_supersets', 'kickstand_rdl', 'band_lat_pulldown', 'step_back_lunge', 'push_up', 'glut_bridge', 'band_pull_apart', 'hammer_curl', 'band_pushdown', 'standing_bicep_curl', 'sleeper_stretch'],
};
const OLD_COPENHAGEN_CUE = 'Short lever: knee on the bench · body straight · long lever once 30 s is easy';
const matches = (list, ids) => list.length === ids.length
  && list.every((x, i) => (ids[i] === '*row_er' ? x.id.endsWith('row_er') : x.id === ids[i]));

/** A day replaced by `seed`'s; exercises the user already has keep their name, cue and load. */
function rebuildFromSeed(program, day, loc, seed = PAIRED) {
  const unit = program.unit || 'lb';
  const existing = new Map(allProgramExercises(program).map((x) => [x.id, x]));
  const next = programList(seed, day, loc).map((ex) => {
    const mine = existing.get(ex.id);
    if (!mine) return { ...ex, increment: convertIncrement(ex.increment, 'lb', unit) };
    const out = { ...mine };
    for (const k of SLOT_KEYS) { if (ex[k] === undefined) delete out[k]; else out[k] = ex[k]; }
    return out;
  });
  return withProgramList(program, day, loc, next);
}

/**
 * Copenhagens back, carries on Wednesday (Oct 2026). Copenhagen plank returns
 * to Armor as 2 sets right, 1 left (an old right adductor magnus injury). The
 * suitcase carry moves to Wednesday, the one lifting day without core work.
 * Days still in their shipped form are rebuilt; exercises the user already has
 * keep their name, cue and load.
 */
export function copenhagenCarryUpdate(program) {
  let p = program;
  const changes = [];
  // Copenhagen at its old per-side default becomes right ×2, left ×1
  const cph = allProgramExercises(p).find((x) => x.id === 'copenhagen_plank');
  const seedCph = allProgramExercises(PAIRED).find((x) => x.id === 'copenhagen_plank');
  if (cph?.cue === OLD_COPENHAGEN_CUE) {
    const { perSide, ...rest } = cph;
    p = updateEverywhere(p, cph.id, { ...rest, cue: seedCph.cue });
    changes.push('Copenhagen plank: sets 1–2 right leg on the bench, set 3 left');
  }
  const rebuild = (day, loc) => { p = rebuildFromSeed(p, day, loc); };
  for (const loc of ['gym', 'home']) {
    if (loc === 'home' && !p.home) continue;
    const label = loc === 'home' ? 'Home ' : '';
    if (matches(programList(p, 'armor', loc), RECOVERY_ARMOR)) {
      rebuild('armor', loc);
      changes.push(`${label}Armor: Copenhagen plank is back, 3 sets (right, right, left), paired with the supine fly`);
    }
    if (matches(programList(p, 'wed', loc), CARRYLESS_WED[loc])) {
      rebuild('wed', loc);
      changes.push(`${label}Wed: suitcase carry 2 × 30–40 m/side, paired with the glute bridge; ${loc === 'home' ? 'band pull-apart' : 'reverse pec deck'} pairs with the standing curl`);
    }
  }
  return { program: p, changes };
}

/**
 * Pair order (Oct 2026): in a pair with 3 sets and 2, the 3-set exercise goes
 * first, so the last round is the extra set rather than a gap in the middle.
 * The short switch rest stays with the first exercise and the end-of-round rest
 * with the second (the seed's rests where it has the same pair). Wednesday's
 * glute bridge drops to 2 sets beside the carry.
 */
export function pairOrderUpdate(program) {
  let p = program;
  const changes = [];
  for (const [loc, day] of SLOTS) {
    if (loc === 'home' && !p.home) continue;
    const before = changes.length;
    let list = programList(p, day, loc);
    const label = `${loc === 'home' ? 'Home ' : ''}${dayLabel(day)}`;
    const bridge = list.find((x) => x.id === 'glut_bridge');
    if (day === 'wed' && bridge?.sets === 3 && list.some((x) => x.id === 'suitcase_carry' && x.group === bridge.group)) {
      list = list.map((x) => (x === bridge ? { ...x, sets: 2 } : x));
      changes.push(`${label}: glute bridge 2 sets`);
    }
    const seed = programList(PAIRED, day, loc);
    const next = [...list];
    for (let i = 0; i < next.length - 1; i++) {
      const [a, b] = [next[i], next[i + 1]];
      if (!a.group || a.group !== b.group || a.sets >= b.sets) continue;
      const sa = seed.find((x) => x.id === a.id && x.group === a.group);
      const sb = seed.find((x) => x.id === b.id && x.group === b.group);
      const fromSeed = sa && sb && seed.indexOf(sb) < seed.indexOf(sa);
      next[i] = { ...b, restSec: fromSeed ? sb.restSec : a.restSec };
      next[i + 1] = { ...a, restSec: fromSeed ? sa.restSec : b.restSec };
      changes.push(`${label}: ${b.name} (${b.sets} sets) before ${a.name} (${a.sets})`);
      i++;
    }
    if (changes.length > before) p = withProgramList(p, day, loc, next);
  }
  return { program: p, changes };
}

// Mon/Fri as the pair-order update left them.
const CALFLESS = {
  gym: {
    mon: ['hack_squat', 'side_lying_cuff_supersets', 'chest_press', 'cs_row', 'leg_curl', 'db_lateral_raise', 'tri_pushdown', 'standing_bicep_curl', 'pallof', 'hammer_curl', 'sleeper_stretch'],
    fri: ['hack_squat', 'side_lying_cuff_supersets', 'single_arm_pulldown', 'landmine_press', 'leg_ext', 'leg_curl', 'db_lateral_raise', 'tri_pushdown', 'body_saw', 'preacher_machine', 'sleeper_stretch', 'hammer_curl'],
  },
  home: {
    mon: ['goblet_squat', 'side_lying_cuff_supersets', 'db_bench_press', 'db_chest_supported_row', 'band_leg_curl', 'db_lateral_raise', 'band_pushdown', 'standing_bicep_curl', 'band_pallof', 'hammer_curl', 'sleeper_stretch'],
    fri: ['goblet_squat', 'side_lying_cuff_supersets', 'band_lat_pulldown', 'incline_db_press', 'band_leg_extension', 'band_leg_curl', 'db_lateral_raise', 'band_pushdown', 'body_saw', 'concentration_curl', 'sleeper_stretch', 'hammer_curl'],
  },
};
const CALF_CHANGES = {
  gym: ['Mon: leg press calf raise 2 × 12–20, paired with the sleeper stretch; Fri: seated calf raise 2 × 12–20, paired with hammer curls (the sleeper stretch ends Friday alone)',
    'Mon/Fri: triceps pushdown 2 sets (was 3)'],
  home: ['Home Mon: single-leg calf raise 2 × 12–20/side, paired with the sleeper stretch; Home Fri: seated DB calf raise 2 × 12–20, paired with hammer curls',
    'Home Mon/Fri: band triceps pushdown 2 sets (was 3)'],
};

/**
 * Calves and triceps (Oct 2026): calves had no direct work, so Monday gets a
 * straight-knee calf raise and Friday a bent-knee one, 2 sets each; Monday and
 * Friday pushdowns drop to 2 sets. Days still in their shipped form are
 * rebuilt; exercises the user already has keep their name, cue and load.
 */
export function calvesUpdate(program) {
  let p = program;
  const changes = [];
  for (const loc of ['gym', 'home']) {
    if (loc === 'home' && !p.home) continue;
    let changed = false;
    for (const day of ['mon', 'fri']) {
      if (!matches(programList(p, day, loc), CALFLESS[loc][day])) continue;
      p = rebuildFromSeed(p, day, loc);
      changed = true;
    }
    if (changed) changes.push(...CALF_CHANGES[loc]);
  }
  return { program: p, changes };
}

/**
 * Straight sets (Nov 2026): a phase for hip patterning (the right leg learning
 * to carry the hinge), the right shoulder, and keeping muscle in a small
 * deficit. Replaces the whole program, gym and home, in the program unit.
 * Exercise ids carry over, so history and progression continue. The program
 * it replaces is saved (see `archive`) and the notice offers Undo.
 */
export function straightSetsUpdate(program) {
  if (!isDayProgram(program) || program.name === STRAIGHT_PROGRAM.name) return { program, changes: [] };
  const unit = program.unit || 'lb';
  return {
    program: convertProgramUnits({ ...structuredClone(STRAIGHT_PROGRAM), unit: 'lb' }, 'lb', unit),
    changes: [
      'Straight sets every day: all sets of one exercise, then the next, with a fixed rest. No more pairs',
      'Lifting days open with the sleeper stretch and the shoulder primer, then Copenhagens (right ×2) and a dowel kickstand hinge right before the legs',
      'Mon: hack squat, chest press, row, leg curl, lateral raise, curls, single-leg calf raise',
      'Wed: kickstand RDL, leg press, pulldown, incline push-up plus, Pallof press, hammer curls',
      'Fri: split squat (new), chest press, row, leg extension, leg curl, lateral raise, curls, single-leg calf raise',
      'Armor (Tue/Thu): about 40 min; the dowel hinge is new, Copenhagens move to the lifting days',
      'Out for now: pushdowns, suitcase carry, body saw, glute bridge, reverse pec deck, landmine press, single-arm pulldown, preacher curl, leg press and seated calf raises',
      'Your previous program is saved under Program → Saved programs. History carries over either way',
    ],
  };
}

const ABS_DAYS = [['gym', 'mon'], ['home', 'wed'], ['gym', 'fri']];
const ABS_CHANGES = {
  'gym mon': 'Mon (gym): lower body + abs: leg press 3 × 10–12, leg extension 3 × 12, seated leg curl 3 × 12, calf raise 3 × 15, reverse crunch 3 × 10, dead bug 2 × 10/side, bent-knee hollow hold 2 × 20 s',
  'home wed': 'Wed (home): Bulgarian split squat 3 × 8–10/leg, glute bridge 3 × 12–15, reverse lunge 2 × 10/leg, Pilates half roll-back 3 × 8, assisted Pilates roll-up 3 × 5, dead bug 2 × 10/side',
  'gym fri': 'Fri (gym): leg press 3 × 12, leg extension 2 × 12, seated leg curl 3 × 12, controlled crunch 3 × 12, partial sit-up 3 × 6–8, bent-knee hollow hold 2 × 20 s',
};

/**
 * Lower body + abs (Nov 2026): Monday and Friday at the gym and Wednesday at
 * home become the seed's lower-body and abdominal-strength days, without the
 * primers. Monday at home, Wednesday at the gym and Friday at home
 * are untouched. Exercises the user already has keep their name, cue and load.
 */
export function lowerBodyAbsUpdate(program) {
  if (!isDayProgram(program)) return { program, changes: [] };
  let p = program;
  const changes = [];
  for (const [loc, day] of ABS_DAYS) {
    if (loc === 'home' && !p.home) continue;
    const want = programList(STRAIGHT_PROGRAM, day, loc).map((x) => x.id).join();
    if (programList(p, day, loc).map((x) => x.id).join() === want) continue;
    p = rebuildFromSeed(p, day, loc, STRAIGHT_PROGRAM);
    changes.push(ABS_CHANGES[`${loc} ${day}`]);
  }
  if (changes.length) changes.push('These three days no longer open with the sleeper stretch, shoulder primer, Copenhagens and dowel hinge. Mon at home, Wed at the gym and Fri at home are unchanged');
  return { program: p, changes };
}

/**
 * Phase 1: Calm & capacity (Nov 2026). Replaces the whole program, gym and
 * home, with the plan-driven seed (program.plan = 'phase1-2026-11'); plan.js
 * then adjusts each session to the plan week. Exercise ids carry over where
 * the exercise is the same, so history and progression continue. The program
 * it replaces is saved (see `archive`) and the notice offers Undo.
 */
export function phase1Update(program) {
  if (!isDayProgram(program) || program.plan === SEED_PROGRAM.plan) return { program, changes: [] };
  const unit = program.unit || 'lb';
  return {
    program: convertProgramUnits({ ...structuredClone(SEED_PROGRAM), unit: 'lb' }, 'lb', unit),
    changes: [
      'Phase 1 (6 weeks): the app now knows the plan week and adjusts each session. Week 1 is 2 sets of everything, week 4 adds a third lateral-raise day, week 6 is an automatic deload',
      'Mon Strength A: leg press, split squat, leg curl, pulldown, chest-supported row, cable lateral raise (to 60–70°), calf raise, Pallof, suitcase carry',
      'Wed Strength B: hip thrust, kickstand RDL, step-up, incline push-up plus, DB floor press, cable row, pushdown, Copenhagen, dead bug',
      'Fri Strength C: leg press, leg curl, cable hip abduction, pulldown, push-up plus, lateral raise, curl, calf raise, reverse crunch',
      'Armor (Tue/Thu): hip abduction, row to ER at 90/90, side-lying shoulder drill, wall slide, side plank, hip flexor stretch; Armor 1 adds bird dog and partial sit-ups, Armor 2 Copenhagens and roll-ups',
      'New on the home screen: Today (shoulder minimum, morning scores, bike and ruck minutes), the plan week, the flare protocol and a weekly check-in for Claude',
      'Your previous program is saved under Program → Saved programs. History carries over either way',
    ],
  };
}

export function simpleWeekUpdate(program) {
  if (program.id === MWF_ID || program.id === PT_ID) return { program, changes: [] };
  const fresh = convertProgramUnits(structuredClone(MWF_PROGRAM), 'lb', program.unit || 'lb');
  return { program: fresh, changes: ['Three full-body workouts with five exercises each. Your previous program is saved.'] };
}

/** PT upper body (Dec 2026): the PT's six upper-body exercises every Mon/Wed/Fri, plus legs. */
export function ptUpperUpdate(program) {
  if (program.id === PT_ID) return { program, changes: [] };
  const fresh = convertProgramUnits(structuredClone(PT_PROGRAM), 'lb', program.unit || 'lb');
  return {
    program: fresh,
    changes: ['Your PT’s upper-body work is in: bottoms-up kettlebell carry, pushdown, chest-supported row, row to external rotation, dead hang and curls, all six every Mon/Wed/Fri, after split squat (Mon), RDL (Wed) or leg press (Fri), with calf raises Mon/Fri. Your previous program is saved.'],
  };
}

/**
 * Suitcase carry (Dec 2026): appended to every Mon/Wed/Fri, gym and home; the
 * rest of the program is kept. A location that already has one on any day
 * (the current seed has it on Wednesday) is left alone.
 */
export function suitcaseCarryUpdate(program) {
  let p = program;
  let changed = false;
  for (const loc of ['gym', 'home']) {
    if (loc === 'home' && !p.home) continue;
    if (['mon', 'wed', 'fri'].some((day) => programList(p, day, loc).some((ex) => ex.id === SUITCASE.id))) continue;
    for (const day of ['mon', 'wed', 'fri']) {
      const list = programList(p, day, loc);
      if (list.some((ex) => ex.id === SUITCASE.id)) continue;
      p = withProgramList(p, day, loc, [...list, { ...SUITCASE, increment: convertIncrement(SUITCASE.increment, 'lb', p.unit || 'lb') }]);
      changed = true;
    }
  }
  return changed
    ? { program: p, changes: ['Suitcase carry 3 × 30 m/side added to the end of Monday, Wednesday and Friday, at the gym and at home'] }
    : { program, changes: [] };
}

/**
 * One carry a session, curls twice a week (Dec 2026): Wednesday drops the
 * curls and the bottoms-up carry and keeps the suitcase carry; Monday and
 * Friday drop the suitcase carry. Removes only those, so other edits are kept.
 */
const CURL_ID = 'standing_bicep_curl';
const KB_CARRY_ID = 'bottoms_up_kb_carry';
export function carriesCurlsUpdate(program) {
  let p = program;
  let changed = false;
  for (const loc of ['gym', 'home']) {
    if (loc === 'home' && !p.home) continue;
    for (const day of ['mon', 'wed', 'fri']) {
      const list = programList(p, day, loc);
      const drop = day === 'wed' ? [CURL_ID, KB_CARRY_ID] : [SUITCASE.id];
      let next = list.filter((ex) => !drop.includes(ex.id));
      if (day === 'wed' && !next.some((ex) => ex.id === SUITCASE.id)) {
        next = [...next, { ...SUITCASE, increment: convertIncrement(SUITCASE.increment, 'lb', p.unit || 'lb') }];
      }
      if (next.length === list.length && next.every((ex, i) => ex === list[i])) continue;
      p = withProgramList(p, day, loc, next);
      changed = true;
    }
  }
  return changed
    ? { program: p, changes: ['One carry a session: suitcase carry on Wednesday, bottoms-up kettlebell carry on Monday and Friday. Curls on Monday and Friday only'] }
    : { program, changes: [] };
}

/**
 * Muscle tags (Dec 2026): split squats also count toward glutes, and exercises
 * stored with no muscles (e.g. the October chest-supported row) get them by name.
 */
export function muscleTagsUpdate(program) {
  let p = program;
  const filled = new Set();
  let glutes = false;
  for (const [loc, day] of SLOTS) {
    if (loc === 'home' && !p.home) continue;
    const list = programList(p, day, loc);
    const next = list.map((ex) => {
      let muscles = ex.muscles?.length ? ex.muscles : musclesOf({ name: ex.name });
      if (ex.id === 'split_squat' && !muscles.includes('glutes')) muscles = [...muscles, 'glutes'];
      if (muscles.length === (ex.muscles?.length || 0)) return ex;
      if (ex.muscles?.length) glutes = true;
      else filled.add(ex.name);
      return { ...ex, muscles };
    });
    if (next.some((ex, i) => ex !== list[i])) p = withProgramList(p, day, loc, next);
  }
  const parts = []; // one line: the notice shows only the last change
  if (glutes) parts.push('Split squats now count toward glutes as well as quads');
  if (filled.size) parts.push(`Muscle groups filled in for ${[...filled].join(', ')}`);
  return { program: p, changes: parts.length ? [parts.join('. ')] : [] };
}

/**
 * Single-arm row and landmine press (Dec 2026): every chest-supported row
 * becomes the single-arm bent-over row, keeping that slot's sets, reps and rest;
 * the press (landmine at the gym, DB floor press at home) goes in after the row
 * on Mon/Wed/Fri. A day that already has either exercise isn't given a second.
 */
export function rowPressUpdate(program) {
  let p = program;
  const isOldRow = (ex) => ex.id === 'db_chest_supported_row' || ex.id === 'cs_row' || /chest.supported.*\brow\b/i.test(ex.name);
  const inUnit = (ex) => ({ ...ex, increment: convertIncrement(ex.increment, 'lb', p.unit || 'lb') });
  for (const loc of ['gym', 'home']) {
    if (loc === 'home' && !p.home) continue;
    for (const day of ['mon', 'wed', 'fri']) {
      const list = programList(p, day, loc);
      const next = [];
      let hasRow = list.some((ex) => ex.id === SINGLE_ARM_ROW.id);
      for (const ex of list) {
        if (!isOldRow(ex)) { next.push(ex); continue; }
        if (hasRow) continue;
        hasRow = true;
        const slot = Object.fromEntries(SLOT_KEYS.filter((k) => ex[k] !== undefined).map((k) => [k, ex[k]]));
        next.push({ ...inUnit(SINGLE_ARM_ROW), ...slot });
      }
      if (!next.some((ex) => ex.id === 'landmine_press' || ex.id === PRESS[loc].id)) {
        const row = next.findIndex((ex) => ex.id === SINGLE_ARM_ROW.id);
        next.splice(row >= 0 ? row + 1 : Math.min(1, next.length), 0, inUnit(PRESS[loc]));
      }
      if (next.length === list.length && next.every((ex, i) => ex === list[i])) continue;
      p = withProgramList(p, day, loc, next);
    }
  }
  return p === program
    ? { program, changes: [] }
    : { program: p, changes: ['Single-arm bent-over row replaces the chest-supported row, and a landmine press joins Mon / Wed / Fri (DB floor press at home)'] };
}

/** Incline push-up (Jan 2027): drops "plus" from the name; the bar height is now free text. */
export function pushUpUpdate(program) {
  let p = program;
  for (const [loc, day] of SLOTS) {
    if (loc === 'home' && !p.home) continue;
    const list = programList(p, day, loc);
    const next = list.map(renamePushUp);
    if (next.some((ex, i) => ex !== list[i])) p = withProgramList(p, day, loc, next);
  }
  return { program: p, changes: p === program ? [] : ['Incline push-up plus is now Incline push-up, with a text box for the bar height instead of a notch number'] };
}

export const PROGRAM_UPDATES = [
  { id: 'full-body-3day-2026-10', title: '3-day full body + Armor', apply: fullBodyUpdate, undo: false },
  { id: 'cuff-straight-arm-2026-10', title: 'Shoulder superset cue', apply: cuffCueUpdate },
  { id: 'control-work-armor-2026-10', title: 'Shoulder control work on Armor', apply: controlWorkUpdate },
  { id: 'pairing-curls-2026-10', title: 'Pairs by room, landmine press, curls 3×/week', apply: pairingUpdate },
  { id: 'supported-dead-bug-2026-10', title: 'Supported dead bug on Armor', apply: supportedDeadBugUpdate },
  { id: 'cuff-dose-2026-10', title: 'Right-shoulder superset dose', apply: cuffDoseUpdate },
  { id: 'capsule-stretch-2026-10', title: 'Daily posterior capsule stretch', apply: capsuleStretchUpdate },
  { id: 'recovery-armor-2026-10', title: 'Armor for recovery', apply: recoveryArmorUpdate },
  { id: 'copenhagen-carry-2026-10', title: 'Copenhagens back, carries on Wednesday', apply: copenhagenCarryUpdate },
  { id: 'pair-order-2026-10', title: 'Three-set exercise first in a pair', apply: pairOrderUpdate },
  { id: 'calves-2026-10', title: 'Calves Mon/Fri, pushdowns 2 sets', apply: calvesUpdate },
  { id: 'straight-sets-2026-11', title: 'Straight sets: hips, shoulder, muscle', apply: straightSetsUpdate,
    archive: { name: 'Full body, paired (Oct 2026)', notes: PAIRED_NOTES } },
  { id: 'lower-body-abs-2026-11', title: 'Lower body + abs: Mon/Fri gym, Wed home', apply: lowerBodyAbsUpdate },
  { id: 'phase1-2026-11', title: 'Phase 1: Calm & capacity', apply: phase1Update,
    archive: { name: 'Straight sets: hips, shoulder, muscle (Nov 2026)', notes: STRAIGHT_NOTES } },
  { id: 'simple-mwf-2026-12', title: 'Three-day full body', apply: simpleWeekUpdate, undo: false,
    archive: { name: 'Previous training program', notes: PHASE_NOTES } },
  { id: 'pt-upper-2026-12', title: 'PT upper body, full body Mon/Wed/Fri', apply: ptUpperUpdate,
    archive: { name: 'Full body · Mon / Wed / Fri (Dec 2026)', notes: MWF_NOTES } },
  { id: 'suitcase-carry-2026-12', title: 'Suitcase carry Mon/Wed/Fri', apply: suitcaseCarryUpdate },
  { id: 'carries-curls-2026-12', title: 'One carry a session, curls Mon/Fri', apply: carriesCurlsUpdate },
  { id: 'muscle-tags-2026-12', title: 'Weekly set counts', apply: muscleTagsUpdate },
  { id: 'row-press-2026-12', title: 'Single-arm row and landmine press', apply: rowPressUpdate },
  { id: 'push-up-height-2027-01', title: 'Incline push-up', apply: pushUpUpdate },
];
