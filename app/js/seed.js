// Mon/Wed/Fri full body built around the PT's upper-body work (Dec 2026):
// bottoms-up kettlebell carry, cable pushdown, row, row to external rotation,
// dead hang and curls, after one lower-body lift a day (split squat, kickstand
// RDL, leg press). Single-arm row, landmine press (floor press at home), row to
// ER, pushdown and dead hang every session; curls and the bottoms-up carry Mon/Fri (the biceps didn't
// tolerate 3x a week), with calf raises; Wednesday ends with a suitcase carry. The program before it
// is frozen in programs/full-body-mwf-2026-12.js.
// Weekly sets: `muscles` get a full set, `helpers` half; `stability` work (hangs,
// carries) is listed on its own instead (see plan.js).
// Reuse exercise ids so past sets still supply the next workout's weights.
export const MAX_EXERCISES = 10;
export const PROGRAM_ID = 'full-body-mwf-pt-2026-12';
const p = (exercise, sets, repMin, repMax, restSec) => ({ ...exercise, sets, repMin, repMax, restSec });

// ---------- lower body ----------
const SPLIT_SQUAT = { id: 'split_squat', name: 'Split squat', increment: 5, perSide: true, muscles: ['quads', 'glutes'], helpers: [], rir: '2', cue: 'Right leg forward first · DB in the hand opposite the front leg, other hand on a rack · back knee down to a pad, torso tall, ribs down · stop short of any front-hip pinch' };
const KICKSTAND = { id: 'kickstand_rdl', name: 'Kickstand RDL', increment: 5, perSide: true, muscles: ['hamstrings', 'glutes'], helpers: [], rir: '2–3', cue: 'Right side first · DB in front, both hands · hips back, 3 s down, until the front hamstring loads · stop where the pelvis stops tipping' };
const LEG_PRESS = { id: 'leg_press', name: 'Leg press', increment: 10, muscles: ['quads'], helpers: ['glutes'], rir: '1–2', cue: 'Feet high, a bit wider, toes slightly out · stop before the pelvis tucks or the left hip pinches' };
const GOBLET = { id: 'goblet_squat', name: 'Goblet squat to bench', increment: 5, muscles: ['quads'], helpers: ['glutes'], rir: '2', cue: 'Tap the bench, don’t sit · torso tall, ribs down · stop before the pelvis tucks' };
const CALF = { id: 'single_leg_calf_raise', name: 'Single-leg calf raise', increment: 5, perSide: true, muscles: ['calves'], helpers: [], rir: '1–2', cue: 'On a step, hand on the wall, DB in the same-side hand · slow stretch, pause at the top' };

// ---------- upper body (from the PT) ----------
const ROW = { id: 'single_arm_db_row', name: 'Single-arm bent-over row', increment: 5, perHand: true, perSide: true, muscles: ['back'], helpers: ['biceps', 'rear_delt'], shoulder: 'load', rir: '3', cue: 'Free hand on a bench · back flat, hips square · pull the elbow toward the hip, stop at the torso line · no shrug or twist' };
// Same id as October's half-kneeling landmine press, so its history carries over.
const LANDMINE = { id: 'landmine_press', name: 'Landmine press', increment: 2.5, perSide: true, muscles: ['front_delt'], helpers: ['chest', 'triceps'], shoulder: 'load', rir: '3', cue: 'Log plates only · half-kneeling, knee down on the pressing side · press up and forward, stop short of any front-of-shoulder pinch' };
// Home has no landmine: the floor press stands in.
const FLOOR_PRESS = { id: 'db_floor_press', name: 'DB floor press (neutral grip)', increment: 5, perHand: true, muscles: ['chest'], helpers: ['triceps', 'front_delt'], shoulder: 'load', rir: '3', cue: 'Lying on the floor · elbows ~45° · pause the upper arms on the floor, no bounce · the floor keeps you out of the range that pinches the front' };
const ROW_ER = { id: 'cable_row_er', name: 'Cable row to external rotation', increment: 2.5, perSide: true, muscles: ['post_cuff'], helpers: ['back', 'rear_delt'], shoulder: 'rehab', cue: 'Light, slow · row, then rotate the forearm up · stop rotating before any front-of-shoulder pinch' };
const BAND_ROW_ER = { id: 'band_row_er', name: 'Band row to external rotation', increment: 0, band: true, perSide: true, muscles: ['post_cuff'], helpers: ['back', 'rear_delt'], shoulder: 'rehab', cue: 'Band at chest height · row, then rotate the forearm up · stop before any pinch' };
const PUSHDOWN = { id: 'tri_pushdown', name: 'Cable triceps pushdown', increment: 5, muscles: ['triceps'], helpers: [], shoulder: 'load', rir: '2', cue: 'Elbows at your sides' };
const BAND_PUSHDOWN = { id: 'band_pushdown', name: 'Band triceps pushdown', increment: 0, band: true, muscles: ['triceps'], helpers: [], shoulder: 'load', cue: 'Band over the pull-up bar · elbows pinned' };
const CURL = { id: 'standing_bicep_curl', name: 'DB curl', increment: 5, perHand: true, muscles: ['biceps'], helpers: [], shoulder: 'load', rir: '2', cue: 'Elbows at your sides' };
const DEAD_HANG = { id: 'dead_hang', name: 'Dead hang', increment: 0, bodyweight: true, measure: 'time', muscles: ['back'], helpers: [], stability: true, shoulder: 'rehab', cue: 'Feet on the floor or a box to take some weight if needed' };
// startWeight seeds the first session; after that, history sets the weight.
// Same id as the earlier programs' suitcase carry, so its history (in meters) carries over.
export const SUITCASE_CARRY = { id: 'suitcase_carry', name: 'Suitcase carry', increment: 5, perHand: true, perSide: true, measure: 'distance', muscles: ['core'], helpers: [], stability: true, cue: 'One DB at your side · stand tall, no lean, slow steps' };
const KB_CARRY = { id: 'bottoms_up_kb_carry', name: 'Bottoms-up kettlebell carry', increment: 4, startWeight: 12, perSide: true, measure: 'distance', distUnit: 'yd', muscles: ['post_cuff'], helpers: [], stability: true, shoulder: 'rehab', cue: 'Kettlebell held upside down, bell up · walk slowly and keep it balanced' };

export const SUITCASE = p(SUITCASE_CARRY, 3, 30, 30, 60);
const suitcase = SUITCASE;
export const SINGLE_ARM_ROW = p(ROW, 3, 10, 12, 75);
export const PRESS = { gym: p(LANDMINE, 3, 8, 12, 75), home: p(FLOOR_PRESS, 3, 8, 12, 75) };

function week(squat, press, rowER, pushdown) {
  // Upper body, in the same order every session.
  const upper = [SINGLE_ARM_ROW, press, p(rowER, 3, 10, 12, 60), p(pushdown, 3, 10, 12, 60)];
  const curl = p(CURL, 3, 10, 10, 60);
  const hang = p(DEAD_HANG, 3, 10, 10, 60);
  const kbCarry = p(KB_CARRY, 3, 10, 10, 60);
  const calf = p(CALF, 3, 12, 15, 45);
  return {
    mon: [p(SPLIT_SQUAT, 3, 8, 10, 90), ...upper, curl, hang, kbCarry, calf],
    wed: [p(KICKSTAND, 3, 8, 10, 90), ...upper, hang, suitcase],
    fri: [p(squat, 3, 8, 12, 120), ...upper, curl, hang, kbCarry, calf],
    armor: [], // Older backup readers require this slot.
  };
}

export const SEED_PROGRAM = {
  id: PROGRAM_ID,
  name: 'Full body + PT upper body · Mon / Wed / Fri',
  ...week(LEG_PRESS, PRESS.gym, ROW_ER, PUSHDOWN),
  home: week(GOBLET, PRESS.home, BAND_ROW_ER, BAND_PUSHDOWN),
};
export const DAY_NOTES = {};

export const DEFAULT_SETTINGS = {
  units: 'lb',
  beep: true,
  lastDeloadAt: null,
  deloadStartedAt: null,
  lastBackupAt: null,
  location: 'gym',
  savedPrograms: [],
  planStart: {}, // planId → local Monday 00:00 of week 1
  planTests: {}, // planId → { testId: true }
  flare: null, // { startedAt } while the flare protocol runs
};
