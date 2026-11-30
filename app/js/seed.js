// Default program: Phase 1 "Calm & capacity" (6 weeks from Mon Nov 30 2026).
// Three strength days (Mon A, Wed B, Fri C) and two Armor days (Tue, Thu),
// at the gym and at home. plan.js adjusts each session to the plan week
// (week 1 two sets, extra lateral-raise day from week 4, week 6 deload),
// the flare protocol and the shoulder progression rule. The program before it
// is frozen in programs/straight-sets-2026-11.js.
//
// Built around:
// - Right shoulder, 5 months after biceps tenodesis (subpectoral), labral
//   debridement and subacromial decompression, with an old remplissage. The
//   deltoid is weak and the subdeltoid bursa irritable, so the deltoid is
//   rebuilt with daily wall isometrics (logged on Today, not here) and light
//   lateral raises to 60–70°, posterior-cuff work stays short-lever, and
//   pressing stays short of the end range (floor press, incline push-up).
//   90/90 ER is cleared, so the row to ER at 90/90 stays.
// - Low back (disc degeneration, sensitive left iliolumbar/QL): no barbell on
//   the back, carries and anti-rotation work to make QL and lateral hip share.
// - Hips: left anterior hip pinches in deep flexion and under-uses its
//   abductors; right TFL/glute min grips and the right adductor is sleepy.
//   Abduction is posterior-biased (leg slightly behind), single-leg work
//   starts on the right, Copenhagens are right ×2, left ×1.
//
// Exercise identity (shared by id everywhere): name, cue, load flags,
// increment, `muscles` (weekly volume), `shoulder` ('rehab' = light shoulder
// drill, progresses only after 2 clean sessions in a row; 'load' = upper-body
// lift, held after a shoulder flag), `rir` (target reps in reserve) and
// `fixedSets` (week 1's 2-set cap and the flare cut leave it alone).
// Per-day prescription: p(ex, sets, repMin, repMax, restSec, extra), where
// extra may set `only` ('armor1' | 'armor2') and `fromWeek`.
const p = (ex, sets, repMin, repMax, restSec, extra = {}) => ({ ...ex, sets, repMin, repMax, restSec, ...extra });

// ---------- legs ----------
const LEG_PRESS = { id: 'leg_press', name: 'Leg press', increment: 10, muscles: ['quads'], rir: '1–2', cue: 'Feet high, a bit wider, toes slightly out · stop before the pelvis tucks or the left hip pinches' };
const SPLIT_SQUAT = { id: 'split_squat', name: 'Split squat', increment: 5, perSide: true, muscles: ['quads'], rir: '2', cue: 'Right leg forward first · DB in the hand opposite the front leg, other hand on a rack · back knee down to a pad, torso tall, ribs down · stop short of any front-hip pinch' };
const LEG_CURL = { id: 'leg_curl', name: 'Seated leg curl', increment: 5, muscles: ['hamstrings'], rir: '1–2', cue: '3 s lowering' };
const HIP_THRUST = { id: 'hip_thrust', name: 'Hip thrust', increment: 10, muscles: ['glutes'], rir: '2', cue: 'Machine, or bench + bar/DB with a pad · ribs down, chin tucked · stop at a straight line, no arch past it · 1-s squeeze' };
const KICKSTAND = { id: 'kickstand_rdl', name: 'Kickstand RDL', increment: 5, perSide: true, muscles: ['hamstrings', 'glutes'], rir: '2–3', cue: 'Right side first · DB in front, both hands · hips back, 3 s down, until the front hamstring loads · stop where the pelvis stops tipping · left low back talks → swap to a cable pull-through 3 × 12' };
const STEP_UP = { id: 'step_up', name: 'Step-up', increment: 5, perHand: true, perSide: true, muscles: ['quads', 'glutes'], rir: '2', cue: 'Right leg first · mid-shin to knee-height box, lower if the left hip pinches · drive through the whole front foot, back foot just along for the ride · slow down' };
const CABLE_ABD = { id: 'cable_hip_abduction', name: 'Standing cable hip abduction', increment: 2.5, perSide: true, muscles: ['glutes'], rir: '2', cue: 'Left side first · leg slightly behind you, toes forward (back of the glute med, not the TFL) · trunk still, no hiking the hip' };
const CALF = { id: 'single_leg_calf_raise', name: 'Single-leg calf raise', increment: 5, perSide: true, muscles: ['calves'], rir: '1–2', cue: 'On a step, hand on the wall, DB in the same-side hand · weaker side first, the other side matches its reps · slow stretch, pause at the top' };
const COPENHAGEN = { id: 'copenhagen_plank', name: 'Copenhagen plank', increment: 0, bodyweight: true, measure: 'time', fixedSets: true, muscles: ['adductors'], cue: 'Sets 1–2 right leg on the bench, set 3 left · short lever: knee on the bench · body straight · long lever once 30 s is easy' };

// ---------- upper body ----------
const PULLDOWN = { id: 'lat_pull_down', name: 'Lat pulldown (neutral grip)', increment: 5, muscles: ['back'], shoulder: 'load', rir: '3', cue: 'Full stretch only as far as the shoulder is happy · Phase 1 test: 3 × 12 at half your bodyweight' };
const DB_ROW = { id: 'db_chest_supported_row', name: 'Chest-supported incline DB row', increment: 5, perHand: true, muscles: ['back'], shoulder: 'load', rir: '3', cue: 'Chest on a ~30° bench · neutral grip · no shrug' };
const CABLE_ROW = { id: 'seated_cable_row', name: 'Seated cable row (neutral)', increment: 5, muscles: ['back'], shoulder: 'load', rir: '3', cue: 'Tall chest · elbows stop at the torso line · no yanking' };
// Same id as the incline push-up, so its bar-notch history continues.
const PUSH_UP = { id: 'push_up', name: 'Incline push-up plus', increment: 0, notch: true, muscles: ['chest'], shoulder: 'load', rir: '2–3', cue: 'Bar in a rack (a bench at home) · elbows ~45° · at the top push the floor away until the shoulder blades spread · 3 × 15 at one height → drop the bar a notch' };
const FLOOR_PRESS = { id: 'db_floor_press', name: 'DB floor press (neutral grip)', increment: 5, perHand: true, muscles: ['chest', 'triceps'], shoulder: 'load', rir: '3', cue: 'Lying on the floor · elbows ~45° · pause the upper arms on the floor, no bounce · the floor keeps you out of the range that pinches the front' };
const PUSHDOWN = { id: 'tri_pushdown', name: 'Rope triceps pushdown', increment: 5, muscles: ['triceps'], shoulder: 'load', rir: '2', cue: 'Elbows at your sides' };
const CURL = { id: 'standing_bicep_curl', name: 'DB curl', increment: 5, perHand: true, muscles: ['biceps'], shoulder: 'load', rir: '2', cue: 'Same weight both arms, set by the right · elbows at your sides · hammer grip every other week' };
// Deltoid rebuild: the bursa dislikes the top of the range, so 60–70° for now.
const CABLE_LATERAL = { id: 'cable_lateral_raise', name: 'Cable lateral raise (to 60–70°)', increment: 2.5, perSide: true, muscles: ['side_delt'], shoulder: 'rehab', rir: '3–4', cue: 'Low pulley, cable behind you · arm ~30° forward of straight out, thumb up · only to 60–70° · 3 s down · stop when the shoulder stops feeling centered' };
const BAND_LATERAL = { id: 'band_lateral_raise', name: 'Band lateral raise (to 60–70°)', increment: 0, band: true, perSide: true, muscles: ['side_delt'], shoulder: 'rehab', rir: '3–4', cue: 'Stand on the band · arm ~30° forward of straight out, thumb up · only to 60–70° · 3 s down · stop when the shoulder stops feeling centered' };

// ---------- core ----------
const PALLOF = { id: 'pallof', name: 'Cable Pallof press', increment: 2.5, perSide: true, muscles: ['core'], cue: 'Ribs down · press out, 2-s hold, resist the rotation' };
const CARRY = { id: 'suitcase_carry', name: 'Suitcase carry', increment: 5, perHand: true, perSide: true, measure: 'distance', muscles: ['core'], cue: 'A DB you could carry for 90 s · stand tall, no lean, slow steps · right hand last · QL and lateral hip share the work' };
const DEAD_BUG = { id: 'dead_bug', name: 'Dead bug', increment: 0, bodyweight: true, perSide: true, muscles: ['core'], cue: 'Brace, ribs down, keep the natural low-back curve · slow · arms overhead only as far as is comfortable' };
const REVERSE_CRUNCH = { id: 'reverse_crunch', name: 'Reverse crunch', increment: 0, bodyweight: true, muscles: ['core'], cue: 'Knees bent · roll the hips up with the abs, no swinging · 3 s down · not in the first hour after waking' };
const PARTIAL_SIT_UP = { id: 'partial_sit_up', name: 'Partial sit-up', increment: 0, bodyweight: true, muscles: ['core'], cue: 'Feet flat, unanchored · curl up until the shoulder blades clear the floor · down one vertebra at a time · not in the first hour after waking' };
const ROLL_UP = { id: 'assisted_pilates_roll_up', name: 'Assisted Pilates roll-up', increment: 0, bodyweight: true, muscles: ['core'], cue: 'Knees bent, hands behind the thighs (or a band round the feet) · peel up one vertebra at a time, roll down slowly · not in the first hour after waking' };
const BIRD_DOG = { id: 'bird_dog', name: 'Bird dog', increment: 0, bodyweight: true, perSide: true, muscles: ['core'], cue: '5-s hold each rep · brace, no sagging or hip rotation' };
const SIDE_PLANK = { id: 'side_plank', name: 'Side plank', increment: 0, bodyweight: true, perSide: true, measure: 'time', muscles: ['core'], cue: 'Straight line, hips up · on your knees for the right elbow until 30 s is comfortable' };

// ---------- Armor: shoulder, hips, mobility ----------
const SIDE_ABD = { id: 'side_lying_hip_abduction', name: 'Side-lying hip abduction (posterior bias)', increment: 0, bodyweight: true, perSide: true, muscles: ['glutes'], cue: 'Leg slightly behind you, toes forward · stop before the low back or QL joins in · 2-s hold at the top · plus one extra set on the left' };
const ROW_ER = { id: 'cable_row_er', name: 'Cable row to ER at 90/90', increment: 2.5, perSide: true, muscles: ['post_cuff'], shoulder: 'rehab', cue: 'Light, slow · elbow ~30° forward of straight out · stop rotating before any front-of-shoulder pinch' };
const BAND_ROW_ER = { id: 'band_row_er', name: 'Band row to ER at 90/90', increment: 0, band: true, perSide: true, muscles: ['post_cuff'], shoulder: 'rehab', cue: 'Band at chest height · elbow ~30° forward of straight out · stop before any pinch' };
// Short lever (bent elbow) is the fallback: the bent-over version made the back of the shoulder sore.
const CUFF = { id: 'side_lying_cuff_supersets', name: 'Side-lying horizontal abduction + flexion (right)', increment: 0.5, muscles: ['post_cuff'], shoulder: 'rehab', cue: 'Side-lying, straight arm, 1 lb: horizontal abduction to the body line → flexion short of overhead · 2-s pause up, 3-s down · sore at the back next day → bend the elbow to 90° for a week' };
const WALL_SLIDE = { id: 'foam_roller_wall_slide', name: 'Foam-roller wall slide', increment: 0, bodyweight: true, muscles: ['serratus'], shoulder: 'rehab', cue: 'Forearms on a roller against the wall · roll up while the shoulder blades wrap forward · only as high as there’s no pinch · 3 s down' };
const HIP_FLEXOR = { id: 'hip_flexor_stretch', name: 'Half-kneeling hip flexor stretch', increment: 0, bodyweight: true, perSide: true, measure: 'time', muscles: [], cue: 'Squeeze the back-leg glute · ribs down, tailbone slightly tucked · extra set on the left' };

const armor = (rowEr, lateral) => [
  p(SIDE_ABD, 2, 12, 15, 30),
  p(rowEr, 3, 12, 15, 30),
  p(CUFF, 2, 8, 12, 30),
  p(WALL_SLIDE, 2, 10, 10, 30),
  p(BIRD_DOG, 2, 6, 6, 30, { only: 'armor1' }),
  p(COPENHAGEN, 3, 15, 30, 45, { only: 'armor2' }),
  p(SIDE_PLANK, 2, 20, 40, 30),
  p(PARTIAL_SIT_UP, 3, 6, 8, 45, { only: 'armor1' }),
  p(ROLL_UP, 3, 5, 5, 45, { only: 'armor2' }),
  p(lateral, 2, 15, 20, 60, { only: 'armor2', fromWeek: 4 }),
  p(HIP_FLEXOR, 2, 30, 30, 15),
];

// ---------- home: dumbbells, bands, a pull-up bar and an incline bench ----------
const GOBLET = { id: 'goblet_squat', name: 'Goblet squat to bench', increment: 5, muscles: ['quads'], rir: '2', cue: 'Tap the bench, don’t sit · torso tall, ribs down · stop before the pelvis tucks' };
const BAND_LEG_CURL = { id: 'band_leg_curl', name: 'Seated band leg curl', increment: 0, band: true, muscles: ['hamstrings'], cue: 'Band anchored low in front · curl the heel under the bench · slow return' };
const BAND_PULLDOWN = { id: 'band_lat_pulldown', name: 'Half-kneeling band pulldown', increment: 0, band: true, muscles: ['back'], shoulder: 'load', cue: 'Band over the pull-up bar · neutral grip · elbows to the ribs' };
const BAND_PALLOF = { id: 'band_pallof', name: 'Band Pallof press', increment: 0, band: true, perSide: true, muscles: ['core'], cue: 'Band at chest height · ribs down · press out, 2-s hold' };
// Same id as the floor glute bridge, so its history continues.
const BRIDGE = { id: 'glut_bridge', name: 'Glute bridge', increment: 5, muscles: ['glutes'], rir: '2', cue: 'DB on the hips · ribs down · stop with hips in line with the torso, no arch · single-leg once 3 × 15 is easy' };
const BAND_PUSHDOWN = { id: 'band_pushdown', name: 'Band triceps pushdown', increment: 0, band: true, muscles: ['triceps'], shoulder: 'load', cue: 'Band over the pull-up bar · elbows pinned' };
const BAND_ABD = { id: 'band_hip_abduction', name: 'Standing band hip abduction', increment: 0, band: true, perSide: true, muscles: ['glutes'], cue: 'Band round the ankles, hand on a wall · left side first · leg slightly behind you, toes forward · no hip hike' };

export const HOME_PROGRAM = {
  mon: [
    p(GOBLET, 3, 8, 12, 120),
    p(SPLIT_SQUAT, 3, 8, 10, 90),
    p(BAND_LEG_CURL, 3, 12, 20, 60),
    p(BAND_PULLDOWN, 3, 10, 15, 75),
    p(DB_ROW, 3, 10, 12, 90),
    p(BAND_LATERAL, 3, 15, 20, 60),
    p(CALF, 3, 12, 15, 45),
    p(BAND_PALLOF, 3, 10, 10, 45),
    p(CARRY, 3, 30, 30, 60),
  ],
  wed: [
    p(BRIDGE, 3, 10, 15, 90),
    p(KICKSTAND, 3, 8, 10, 90),
    p(STEP_UP, 3, 8, 10, 75),
    p(PUSH_UP, 3, 10, 15, 75),
    p(FLOOR_PRESS, 3, 10, 12, 90),
    p(DB_ROW, 2, 12, 12, 75),
    p(BAND_PUSHDOWN, 2, 12, 20, 60),
    p(COPENHAGEN, 3, 15, 30, 45),
    p(DEAD_BUG, 3, 8, 8, 45),
  ],
  fri: [
    p(GOBLET, 3, 12, 15, 90),
    p(BAND_LEG_CURL, 2, 12, 20, 60),
    p(BAND_ABD, 2, 12, 15, 45),
    p(BAND_PULLDOWN, 3, 12, 15, 75),
    p(PUSH_UP, 3, 10, 15, 75),
    p(BAND_LATERAL, 3, 15, 20, 60),
    p(CURL, 3, 10, 15, 60),
    p(CALF, 3, 12, 15, 45),
    p(REVERSE_CRUNCH, 3, 8, 12, 45),
  ],
  armor: armor(BAND_ROW_ER, BAND_LATERAL),
};

export const SEED_PROGRAM = {
  name: 'Phase 1: Calm & capacity (Nov 2026)',
  plan: 'phase1-2026-11',
  dayNames: { mon: 'Strength A', wed: 'Strength B', fri: 'Strength C', armor: 'Armor' },
  mon: [
    p(LEG_PRESS, 3, 8, 12, 150),
    p(SPLIT_SQUAT, 3, 8, 10, 90),
    p(LEG_CURL, 3, 10, 12, 75),
    p(PULLDOWN, 3, 10, 12, 90),
    p(DB_ROW, 3, 10, 12, 90),
    p(CABLE_LATERAL, 3, 15, 20, 60),
    p(CALF, 3, 12, 15, 45),
    p(PALLOF, 3, 10, 10, 45),
    p(CARRY, 3, 30, 30, 60),
  ],
  wed: [
    p(HIP_THRUST, 3, 8, 12, 120),
    p(KICKSTAND, 3, 8, 10, 90),
    p(STEP_UP, 3, 8, 10, 75),
    p(PUSH_UP, 3, 10, 15, 75),
    p(FLOOR_PRESS, 3, 10, 12, 90),
    p(CABLE_ROW, 2, 12, 12, 75),
    p(PUSHDOWN, 2, 12, 15, 60),
    p(COPENHAGEN, 3, 15, 30, 45),
    p(DEAD_BUG, 3, 8, 8, 45),
  ],
  fri: [
    p(LEG_PRESS, 3, 12, 15, 120),
    p(LEG_CURL, 2, 12, 15, 60),
    p(CABLE_ABD, 2, 12, 15, 45),
    p(PULLDOWN, 3, 12, 15, 75),
    p(PUSH_UP, 3, 10, 15, 75),
    p(CABLE_LATERAL, 3, 15, 20, 60),
    p(CURL, 3, 10, 15, 60),
    p(CALF, 3, 12, 15, 45),
    p(REVERSE_CRUNCH, 3, 8, 12, 45),
  ],
  armor: armor(ROW_ER, CABLE_LATERAL),
  home: HOME_PROGRAM,
};

// Shown at the top of a session and in the program editor: a title and its
// bullets. Cues live on the exercises; the plan week shows above these.
const WARMUP = { title: 'Warm-up, about 8 min', items: [
  'Bike 4 min, easy (or a brisk walk at home)',
  '90-90 breathing, feet on the wall: 5 slow exhales',
  'Left side-lying hip abduction + ER ×10',
  'Quadruped rock-back ×8',
  'Dowel hinge ×6/side, right first',
  'One light ramp-up set before each of the first two lifts',
] };
export const DAY_NOTES = {
  mon: [WARMUP],
  wed: [WARMUP],
  fri: [WARMUP],
  armor: [
    { title: 'Opener, about 5 min', items: [
      '90-90 breathing, feet on the wall: 5 exhales ×2',
      'Adductor rock-back ×8/side',
      '90/90 hip switches ×6/side',
    ] },
    { title: 'Afterwards', items: [
      'Zone 2 bike for this week’s minutes: full sentences, RPE 3–4, heart rate ≤ ~135',
      'Log the minutes on the home screen (Today)',
    ] },
  ],
};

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
