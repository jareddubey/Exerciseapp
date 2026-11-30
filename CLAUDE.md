# Gym Tracker

Offline-first PWA (plain ES modules, no build) for one person's training
plan. `app/` is the deployed site; `npm test` runs the Node tests. See
README.md for the architecture and `docs/training-plan.md` for the plan.

- **Weekly check-ins:** the user pastes the app's check-in report and types
  `/checkin`. Follow `.claude/skills/checkin/SKILL.md`.
- **The repository is public** (GitHub Pages). Never commit check-in
  reports, backups, symptom scores, body measurements or lab values.
- **Program changes** ship as one-time updates in `app/js/updates.js`
  (`PROGRAM_UPDATES`), mirrored in `app/js/seed.js`; plan-week rules live in
  `app/js/plan.js`. Old programs are frozen under `app/js/programs/`.
- Keep exercise ids when the exercise is the same, so history carries over.
- Pure logic (`logic.js`, `plan.js`, `report.js`, `backup.js`, `updates.js`)
  gets unit tests; `app.js` is the UI. New modules go in `app/sw.js` `ASSETS`.
- Deploys run from the default branch (`claude/gym-tracker-ab-pwa-ul38x1`).
