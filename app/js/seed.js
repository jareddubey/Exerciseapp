// Mon/Wed/Fri full body built around the PT's upper-body work (Dec 2026):
// bottoms-up kettlebell carry, cable pushdown, chest-supported row, row to
// external rotation, dead hang and curls, after one lower-body lift a day
// (split squat, kickstand RDL, leg press). Row, row to ER, pushdown and dead
// hang every session; curls and the bottoms-up carry Mon/Fri (the biceps didn't
// tolerate 3x a week), with calf raises; Wednesday ends with a suitcase carry. The program before it
// is frozen in programs/full-body-mwf-2026-12.js.
// Reuse exercise ids so past sets still supply the next workout's weights.
export const MAX_EXERCISES = 9;
export const PROGRAM_ID = 'full-body-mwf-pt-2026-12';
const p = (exercise, sets, repMin, repMax, restSec) => ({ ...exercise, sets, repMin, repMax, restSec });

// ---------- lower body ----------
const SPLIT_SQUAT = { id: 'split_squat', name: 'Split squat', increment: 5, perSide: true, muscles: ['quads', 'glutes'], rir: '2', cue: 'Right leg forward first · DB in the hand opposite the front leg, other hand on a rack · back knee down to a pad, torso tall, ribs down · stop short of any front-hip pinch' };
const KICKSTAND = { id: 'kickstand_rdl', name: 'Kickstand RDL', increment: 5, perSide: true, muscles: ['hamstrings', 'glutes'], rir: '2–3', cue: 'Right side first · DB in front, both hands · hips back, 3 s down, until the front hamstring loads · stop where the pelvis stops tipping' };
const LEG_PRESS = { id: 'leg_press', name: 'Leg press', increment: 10, muscles: ['quads'], rir: '1–2', cue: 'Feet high, a bit wider, toes slightly out · stop before the pelvis tucks or the left hip pinches' };
const GOBLET = { id: 'goblet_squat', name: 'Goblet squat to bench', increment: 5, muscles: ['quads'], rir: '2', cue: 'Tap the bench, don’t sit · torso tall, ribs down · stop before the pelvis tucks' };
const CALF = { id: 'single_leg_calf_raise', name: 'Single-leg calf raise', increment: 5, perSide: true, muscles: ['calves'], rir: '1–2', cue: 'On a step, hand on the wall, DB in the same-side hand · slow stretch, pause at the top' };

// ---------- upper body (from the PT) ----------
const ROW = { id: 'db_chest_supported_row', name: 'Chest-supported incline DB row', increment: 5, perHand: true, muscles: ['back'], shoulder: 'load', rir: '3', cue: 'Chest on a ~30° bench · neutral grip · no shrug' };
const ROW_ER = { id: 'cable_row_er', name: 'Cable row to external rotation', increment: 2.5, perSide: true, muscles: ['post_cuff'], shoulder: 'rehab', cue: 'Light, slow · row, then rotate the forearm up · stop rotating before any front-of-shoulder pinch' };
const BAND_ROW_ER = { id: 'band_row_er', name: 'Band row to external rotation', increment: 0, band: true, perSide: true, muscles: ['post_cuff'], shoulder: 'rehab', cue: 'Band at chest height · row, then rotate the forearm up · stop before any pinch' };
const PUSHDOWN = { id: 'tri_pushdown', name: 'Cable triceps pushdown', increment: 5, muscles: ['triceps'], shoulder: 'load', rir: '2', cue: 'Elbows at your sides' };
const BAND_PUSHDOWN = { id: 'band_pushdown', name: 'Band triceps pushdown', increment: 0, band: true, muscles: ['triceps'], shoulder: 'load', cue: 'Band over the pull-up bar · elbows pinned' };
const CURL = { id: 'standing_bicep_curl', name: 'DB curl', increment: 5, perHand: true, muscles: ['biceps'], shoulder: 'load', rir: '2', cue: 'Elbows at your sides' };
const DEAD_HANG = { id: 'dead_hang', name: 'Dead hang', increment: 0, bodyweight: true, measure: 'time', muscles: ['back'], shoulder: 'rehab', cue: 'Feet on the floor or a box to take some weight if needed' };
// startWeight seeds the first session; after that, history sets the weight.
// Same id as the earlier programs' suitcase carry, so its history (in meters) carries over.
export const SUITCASE_CARRY = { id: 'suitcase_carry', name: 'Suitcase carry', increment: 5, perHand: true, perSide: true, measure: 'distance', muscles: ['core'], cue: 'One DB at your side · stand tall, no lean, slow steps' };
const KB_CARRY = { id: 'bottoms_up_kb_carry', name: 'Bottoms-up kettlebell carry', increment: 4, startWeight: 12, perSide: true, measure: 'distance', distUnit: 'yd', muscles: ['post_cuff'], shoulder: 'rehab', cue: 'Kettlebell held upside down, bell up · walk slowly and keep it balanced' };

export const SUITCASE = p(SUITCASE_CARRY, 3, 30, 30, 60);
const suitcase = SUITCASE;

function week(squat, rowER, pushdown) {
  // The PT's exercises, in the same order every session.
  const pulls = [p(ROW, 3, 10, 12, 75), p(rowER, 3, 10, 12, 60), p(pushdown, 3, 10, 12, 60)];
  const curl = p(CURL, 3, 10, 10, 60);
  const hang = p(DEAD_HANG, 3, 10, 10, 60);
  const kbCarry = p(KB_CARRY, 3, 10, 10, 60);
  const calf = p(CALF, 3, 12, 15, 45);
  return {
    mon: [p(SPLIT_SQUAT, 3, 8, 10, 90), ...pulls, curl, hang, kbCarry, calf],
    wed: [p(KICKSTAND, 3, 8, 10, 90), ...pulls, hang, suitcase],
    fri: [p(squat, 3, 8, 12, 120), ...pulls, curl, hang, kbCarry, calf],
    armor: [], // Older backup readers require this slot.
  };
}

export const SEED_PROGRAM = {
  id: PROGRAM_ID,
  name: 'Full body + PT upper body · Mon / Wed / Fri',
  ...week(LEG_PRESS, ROW_ER, PUSHDOWN),
  home: week(GOBLET, BAND_ROW_ER, BAND_PUSHDOWN),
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
