---
name: checkin
description: Weekly training check-in. Use when the user pastes a "Gym Tracker check-in" report (or a JSON backup) or types /checkin. Reads the report against the training plan, decides adjustments like a physio/coach, ships program changes to the app, and replies with what changed and what to focus on.
---

# Weekly check-in

The user follows `docs/training-plan.md` in the Gym Tracker app. Once a week
they paste the report from **Home → Weekly check-in for Claude** (or attach a
JSON backup: run `node scripts/checkin.mjs <file> [YYYY-MM-DD]` to get the
same report). You start cold every time: the report, this file, the plan doc
and the code are your whole context.

**The repository is public.** Never commit the report, a backup, scores,
weights or notes from it. Commits describe program changes in general terms.

## 1. Read the report

If there is no report in the message, ask for it (Home → Weekly check-in →
Copy) and stop. Otherwise read, in this order:

1. **Safety.** Shoulder flags (pinch, night pain, morning score ≥ 4), the
   flare state, morning back scores, notes mentioning pinch, front of the
   shoulder, left low back, hip pinch. Anything that sounds structural
   (sudden loss of strength, a pop, numbness, night pain most nights,
   swelling) → advise contacting the surgeon/PT before training on; don't
   adjust around it.
2. **Adherence.** Strength 3/3, Armor 2/2, bike minutes vs target, the
   Saturday walk/ruck, shoulder-minimum days. Low adherence is a scheduling
   problem first: make the week fit their life rather than adding work.
3. **Performance.** Per exercise: top of range reached (the report says
   "top of range"), stalls (same weight and reps for 2+ weeks), skipped
   exercises, notes. Compare with the previous week in the same report.
4. **Volume.** Done vs planned vs target per muscle group. Short because of
   skipped sessions → no change; short by design (week 1, deload, flare) →
   expected.

## 2. Decide (the plan's rules)

- One shoulder change per week, at most. A flag or flare this week → no
  shoulder change next week; 2+ flag days or a flare → consider repeating the
  week (the user taps **Settings → Repeat a week**; you can't change the plan
  start from code).
- A drill that pinches → regress the lever, range or angle (bent elbow,
  lower height, shorter range) via its cue or a swap, not just less load.
- Lower-body and aerobic work keep progressing through shoulder trouble.
- Left low back complaints on the kickstand RDL → cable pull-through 3 × 12.
  Back morning score up after the ruck → hold the pack weight.
- Bodyweight/band/bar-height exercises at the top for 2 weeks → harder variation
  or a lower bar (the app shows a badge; check it was taken).
- Week 6 (or later): read the tests. All passed → design Phase 2 from the
  plan doc (step 3). Not all → name the missing ones, repeat weeks 4–5, and
  check again.
- Keep changes few and explain each in one line. "No changes" is a fine
  answer for a good week.

## 3. Ship it

- **Week rules or targets** (sets per week, bike minutes, ruck, notes,
  tests): edit `PHASE1.weeks` / `PHASE1.tests` in `app/js/plan.js`. No update
  needed; the new code applies on the next app update.
- **Exercises** (swap, cue, sets, reps, rest, `only`, `fromWeek`): add a
  one-time update to `PROGRAM_UPDATES` in `app/js/updates.js`, id
  `checkin-YYYY-MM-DD`, with a clear title and `changes` lines (they show on
  the home screen). Change exercises by id with `updateEverywhere` /
  `withProgramList`, only where the program still has the shipped value, so
  the user's own edits survive. Make the same change in `app/js/seed.js` so
  a fresh install matches: the test "every update in order takes an A/B
  program to the current seed" enforces it. Keep ids for the same exercise
  (history carries over); a new id for a different one.
- **A new phase:** freeze the current seed as
  `app/js/programs/phase1-2026-11.js` (like `straight-sets-2026-11.js`),
  point older updates and their tests at the frozen copy, add `PHASE2` to
  `PLANS` in `plan.js`, write the new seed with `plan: '<phase2 id>'`, and add
  an update with `archive` (see `phase1Update`). The app starts week 1 of the
  new plan on the Monday it arrives.
- Weekly volume targets live in the plan; `tests/program.test.js` checks the
  program lands in them. Update both together.
- Run `npm test`. For UI changes, drive the app with Playwright (see
  README → Run locally).
- Commit on the session's branch and push. **Deploys go out from the default
  branch** (`claude/gym-tracker-ab-pwa-ul38x1`), so the change reaches the
  phone only once merged there: offer to open a pull request. After the
  deploy, the app shows "Update now", then the change notice.

## 4. Reply

Short, in this order: how the week went (2–3 lines, specific numbers); what
changes and why (one line each, or "no changes"); next week's focus (the
plan week's shoulder change, cardio and Saturday targets); anything to ask the
PT. Say if the user needs to do something in the app (repeat a week, tick
tests, start or end the flare protocol, update the app).
