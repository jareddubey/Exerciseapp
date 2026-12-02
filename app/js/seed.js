// Reuse exercise ids so past sets still supply the next workout's weights.
export const MAX_EXERCISES = 5;
export const PROGRAM_ID = 'full-body-mwf';
const p = (exercise, sets, repMin, repMax, restSec) => ({ ...exercise, sets, repMin, repMax, restSec });

const LEG_PRESS = { id: 'leg_press', name: 'Leg press', increment: 10, muscles: ['quads'], rir: '1–2', cue: 'Feet high, a bit wider, toes slightly out · stop before the pelvis tucks or the left hip pinches' };
const HIP_THRUST = { id: 'hip_thrust', name: 'Hip thrust', increment: 10, muscles: ['glutes'], rir: '2', cue: 'Machine, or bench + bar/DB with a pad · ribs down, chin tucked · stop at a straight line, no arch past it · 1-s squeeze' };
const STEP_UP = { id: 'step_up', name: 'Step-up', increment: 5, perHand: true, perSide: true, muscles: ['quads', 'glutes'], rir: '2', cue: 'Right leg first · mid-shin to knee-height box, lower if the left hip pinches · drive through the whole front foot, back foot just along for the ride · slow down' };
const PULLDOWN = { id: 'lat_pull_down', name: 'Lat pulldown (neutral grip)', increment: 5, muscles: ['back'], shoulder: 'load', rir: '3', cue: 'Full stretch only as far as the shoulder is happy · Phase 1 test: 3 × 12 at half your bodyweight' };
const DB_ROW = { id: 'db_chest_supported_row', name: 'Chest-supported incline DB row', increment: 5, perHand: true, muscles: ['back'], shoulder: 'load', rir: '3', cue: 'Chest on a ~30° bench · neutral grip · no shrug' };
const PUSH_UP = { id: 'push_up', name: 'Incline push-up plus', increment: 0, notch: true, muscles: ['chest'], shoulder: 'load', rir: '2–3', cue: 'Bar in a rack (a bench at home) · elbows ~45° · at the top push the floor away until the shoulder blades spread' };
const FLOOR_PRESS = { id: 'db_floor_press', name: 'DB floor press (neutral grip)', increment: 5, perHand: true, muscles: ['chest', 'triceps'], shoulder: 'load', rir: '3', cue: 'Lying on the floor · elbows ~45° · pause the upper arms on the floor, no bounce · the floor keeps you out of the range that pinches the front' };
const CABLE_LATERAL = { id: 'cable_lateral_raise', name: 'Cable lateral raise (to 60–70°)', increment: 2.5, perSide: true, muscles: ['side_delt'], shoulder: 'rehab', rir: '3–4', cue: 'Low pulley, cable behind you · arm ~30° forward of straight out, thumb up · only to 60–70° · 3 s down · stop when the shoulder stops feeling centered' };
const BAND_LATERAL = { id: 'band_lateral_raise', name: 'Band lateral raise (to 60–70°)', increment: 0, band: true, perSide: true, muscles: ['side_delt'], shoulder: 'rehab', rir: '3–4', cue: 'Stand on the band · arm ~30° forward of straight out, thumb up · only to 60–70° · 3 s down · stop when the shoulder stops feeling centered' };
const PALLOF = { id: 'pallof', name: 'Cable Pallof press', increment: 2.5, perSide: true, muscles: ['core'], cue: 'Ribs down · press out, 2-s hold, resist the rotation' };
const DEAD_BUG = { id: 'dead_bug', name: 'Dead bug', increment: 0, bodyweight: true, perSide: true, muscles: ['core'], cue: 'Brace, ribs down, keep the natural low-back curve · slow · arms overhead only as far as is comfortable' };
const BIRD_DOG = { id: 'bird_dog', name: 'Bird dog', increment: 0, bodyweight: true, perSide: true, muscles: ['core'], cue: '5-s hold each rep · brace, no sagging or hip rotation' };
const ROW_ER = { id: 'cable_row_er', name: 'Cable row to ER at 90/90', increment: 2.5, perSide: true, muscles: ['post_cuff'], shoulder: 'rehab', cue: 'Light, slow · elbow ~30° forward of straight out · stop rotating before any front-of-shoulder pinch' };
const BAND_ROW_ER = { id: 'band_row_er', name: 'Band row to ER at 90/90', increment: 0, band: true, perSide: true, muscles: ['post_cuff'], shoulder: 'rehab', cue: 'Band at chest height · elbow ~30° forward of straight out · stop before any pinch' };
const WALL_SLIDE = { id: 'foam_roller_wall_slide', name: 'Foam-roller wall slide', increment: 0, bodyweight: true, muscles: ['serratus'], shoulder: 'rehab', cue: 'Forearms on a roller against the wall · roll up while the shoulder blades wrap forward · only as high as there’s no pinch · 3 s down' };
const GOBLET = { id: 'goblet_squat', name: 'Goblet squat to bench', increment: 5, muscles: ['quads'], rir: '2', cue: 'Tap the bench, don’t sit · torso tall, ribs down · stop before the pelvis tucks' };
const BAND_PULLDOWN = { id: 'band_lat_pulldown', name: 'Half-kneeling band pulldown', increment: 0, band: true, muscles: ['back'], shoulder: 'load', cue: 'Band over the pull-up bar · neutral grip · elbows to the ribs' };
const BAND_PALLOF = { id: 'band_pallof', name: 'Band Pallof press', increment: 0, band: true, perSide: true, muscles: ['core'], cue: 'Band at chest height · ribs down · press out, 2-s hold' };
const BRIDGE = { id: 'glut_bridge', name: 'Glute bridge', increment: 5, muscles: ['glutes'], rir: '2', cue: 'DB on the hips · ribs down · stop with hips in line with the torso, no arch' };

function week(squat, hinge, pulldown, lateral, rowER, pallof) {
  return {
    mon: [p(squat, 2, 8, 12, 90), p(DB_ROW, 2, 10, 12, 75), p(PUSH_UP, 2, 8, 12, 75),
      p(WALL_SLIDE, 2, 10, 10, 30), p(pallof, 2, 8, 10, 45)],
    wed: [p(hinge, 2, 8, 12, 90), p(pulldown, 2, 10, 12, 75), p(FLOOR_PRESS, 2, 8, 12, 75),
      p(lateral, 2, 15, 20, 60), p(DEAD_BUG, 2, 6, 8, 45)],
    fri: [p(STEP_UP, 2, 8, 10, 90), p(DB_ROW, 2, 10, 12, 75), p(PUSH_UP, 2, 8, 12, 75),
      p(rowER, 2, 12, 15, 45), p(BIRD_DOG, 2, 6, 6, 30)],
    armor: [], // Older backup readers require this slot.
  };
}

export const SEED_PROGRAM = {
  id: PROGRAM_ID,
  name: 'Full body · Mon / Wed / Fri',
  ...week(LEG_PRESS, HIP_THRUST, PULLDOWN, CABLE_LATERAL, ROW_ER, PALLOF),
  home: week(GOBLET, BRIDGE, BAND_PULLDOWN, BAND_LATERAL, BAND_ROW_ER, BAND_PALLOF),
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
