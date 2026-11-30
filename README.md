# Gym Tracker

An offline-first web app for following a phased training plan on your phone: three strength days (Mon/Wed/Fri) plus a Tue/Thu "Armor" day (core, hips, shoulder). It knows the plan week and adjusts each session to it, shows last session's numbers, prefills weights, suggests when to add weight (double progression, with a stricter rule for the rehabbing shoulder), keeps a daily log (shoulder minimum, morning symptom scores, bike and ruck minutes), runs the flare protocol, and writes a weekly check-in report to paste to Claude. Data stays on the device in IndexedDB. There are no accounts, no backend, and no tracking.

The plan itself is in [docs/training-plan.md](docs/training-plan.md).

## Stack

- Plain HTML, CSS, and JavaScript ES modules. No framework, no build step, no runtime dependencies.
- PWA: `manifest.webmanifest`, an offline service worker (`sw.js`), and icons.
- Storage: IndexedDB (`kv` store for program and settings, `sessions` store for workouts). `localStorage` holds only small UI state (rest timer, scroll position, dismissed banners).
- Tests: Node's built-in test runner (`node --test`).

```
app/                    ← the deployable static site
  index.html
  manifest.webmanifest
  sw.js                 service worker (cache-first app shell)
  css/app.css
  js/seed.js            default program (Phase 1, gym + home) + settings
  js/plan.js            the training plan: plan week, week rules, flare, shoulder rule, weekly progress, volume
  js/report.js          the weekly check-in report (Markdown)
  js/programs/          earlier programs, frozen (paired-2026-10.js, straight-sets-2026-11.js)
  js/updates.js         one-time program updates for existing installs
  js/logic.js           pure logic: nextDay, suggestWeight, pairs, deloadStatus, …
  js/backup.js          pure export/import planning + CSV
  js/db.js              IndexedDB wrapper
  js/chart.js           tiny inline-SVG line chart
  js/app.js             UI, router, rest timer, wake lock
  icons/
tests/                  unit tests for logic, program, updates and backup
scripts/make-icons.mjs  regenerates PNG icons from icons/icon.svg (Playwright)
scripts/checkin.mjs     prints the check-in report from a JSON backup
.claude/skills/checkin  how Claude runs the weekly check-in (/checkin)
.github/workflows/pages.yml
```

## Run locally

Requires Node 18+ (only for the dev server and tests).

```sh
npm start          # serves ./app at http://localhost:8080
npm test           # unit tests
```

Any static server works (`python3 -m http.server -d app 8080`). Service workers need `localhost` or HTTPS.

To test on your phone over Wi-Fi, use the deployed HTTPS site. Over plain `http://<lan-ip>`, service workers and install don't work.

**Service worker in development:** the app shell is cache-first, so after editing files either tick *Update on reload* in DevTools → Application → Service Workers, or change `VERSION` in `app/sw.js`. The deploy workflow stamps the commit SHA into `VERSION` automatically, so each deploy ships a fresh cache and the app shows an *Update now* banner on the home screen.

## Build

There is no build step. `app/` is the production output.

## Deploy to GitHub Pages

1. Push this repo to GitHub. The workflow `.github/workflows/pages.yml` runs the tests on every push and deploys `app/` from the **default branch**.
2. In the repo, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. Pages on a private repo needs a paid GitHub plan; otherwise make the repo public.
3. Merge to the default branch, or run the workflow by hand from the **Actions** tab (*Run workflow*).
4. Open `https://<user>.github.io/<repo>/`. For this repo that's **https://jareddubey.github.io/Exerciseapp/**.

Netlify or any other static host works too: publish the `app/` directory, with no build command.

## Install on iPhone

1. Open the URL in **Safari** (not an in-app browser).
2. Tap **Share → Add to Home Screen**.
3. Launch it once from the Home Screen icon while online. After that it works in airplane mode.

iOS can delete website data for sites that go unused. Installing to the Home Screen protects against that, but keep exporting backups (**Settings & backup → Export backup**). The app reminds you after 14 days.

## How it works

- **Training plan**: the program names its plan (`program.plan`, defined in `plan.js`); the plan's week 1 starts on the Monday the program arrives (**Settings → Training plan** can repeat a week, skip ahead or restart). Each session is built for the plan week: Phase 1 has week 1 at 2 sets of everything, week 4 adds a third lateral-raise day (`fromWeek`), week 6 is an automatic deload, and Armor alternates Armor 1 / Armor 2 (`only`) by how many Armor sessions are done that week. Weeks 1–2 hold weights; progression starts in week 3. The home screen shows the plan week: what changes, targets vs done, and in week 6 the tests for the next phase.
- **Today**: a daily log on the home screen: the shoulder minimum (wall isometrics + cross-body stretch), the post-meal walk, morning shoulder and low-back scores (0–10), front pinch and night pain, bike minutes (and whether it was intervals), walk/ruck minutes and pack weight, a note. Stored by date in IndexedDB (`kv` key `daily`).
- **Shoulder rule**: exercises tagged `shoulder: 'rehab'` (light shoulder drills) add weight only after 2 sessions in a row at the top of the range; no upper-body exercise (`shoulder: 'rehab' | 'load'`) adds weight within 3 days of a shoulder flag (pinch, night pain, or a morning score of 4+). The card shows **HOLD** and why.
- **Flare protocol**: suggested when the morning shoulder score is 5+, 2+ above the last week's median, or there's night pain. Once started: days 1–5 halve the sets of shoulder/upper-body exercises, days 6–14 restore them but hold their weights.
- **Weekly check-in**: **Home → Weekly check-in for Claude** builds a Markdown report of this plan week and the last (targets vs done, the daily log, every session set by set, sets per muscle group vs the plan's targets, flare state, tests). Copy or share it into a chat with Claude and type `/checkin`. Claude ships changes as program updates.
- **Days** (Phase 1): Mon Strength A (leg press, split squat, leg curl, pulldown, chest-supported row, cable lateral raise to 60–70°, calf raise, Pallof, suitcase carry), Wed Strength B (hip thrust, kickstand RDL, step-up, incline push-up plus, DB floor press, cable row, pushdown, Copenhagen, dead bug), Fri Strength C (leg press, leg curl, cable hip abduction, pulldown, push-up plus, lateral raise, curl, calf raise, reverse crunch). Armor on Tue/Thu: posterior-bias hip abduction, row to ER at 90/90, side-lying shoulder drill, wall slide, side plank, hip flexor stretch; Armor 1 adds bird dog and partial sit-ups, Armor 2 Copenhagens, roll-ups and (from week 4) lateral raises; then the zone 2 bike. Home versions use dumbbells, bands, a pull-up bar and a bench. Each exercise carries `muscles` (for weekly volume), an optional `shoulder` tag and a target `rir`, shown on its card. The reasons (right shoulder after surgery, low back, hips) are in the comments in `seed.js` and in the plan doc.
- **Next session**: today's scheduled day. If it's already done today, or on a weekend, the first lifting day not yet done this week (Mon-Sun), else Armor. The home screen also lets you start any other day. Sessions from the old A/B program keep their A/B labels in history.
- **Pairs** (optional; the current program has none): exercises with the same pair letter on a day (A1, A2) alternate sets and are grouped together in the session. Each exercise's rest is the rest *after* it, before the next one, so A1 → short rest → A2 → longer rest → A1. The rest timer names what's next and moves on to the next pair when one is finished. Set the letter under **Program → Edit → Pair letter**.
- **Gym or Home**: a toggle on the start screen picks where you're training. Home Mon/Wed/Fri work the same patterns with dumbbells, a pull-up bar, bands and an incline bench; Armor is the same in both places. Home exercises have their own ids, so their history and progression are separate from the gym; exercises that are truly the same (lateral raise, push-up, Armor) share an id. Edit the home days under **Program → Home**.
- **Load types**: each exercise is *Weight*, *Dumbbells* (logged per hand, shown as "lb ea"), *Bodyweight* or *Band* (no weight; note the band in the exercise note), or *Bar height* (the weight column holds the notch, e.g. incline push-ups). When every set reaches the top of the range, a band shows **↑ Stronger band**, a bar height **↓ Lower the bar a notch**, and a bodyweight exercise with a range **↑ Harder variation**.
- **Reps, seconds or meters**: each exercise counts reps, seconds (holds such as side plank) or meters (carries). The −/+ buttons move seconds and meters by 5.
- **Program updates**: changes to the default program ship as one-time updates (`app/js/updates.js`) that run on launch and show a home-screen notice. Small updates work by exercise id and offer **Undo**; the 3-day redesign replaced the A/B program and has no Undo. The straight-sets update (Nov 2026) replaces the paired program, offers Undo, and saves the paired program under Saved programs. The lower-body + abs update (Nov 2026) rebuilds Mon/Fri at the gym and Wed at home. The Phase 1 update (Nov 2026) replaces the straight-sets program with the plan-driven Phase 1 program, saves the old one under Saved programs and offers Undo; the straight-sets program is frozen in `app/js/programs/straight-sets-2026-11.js`. The Oct 2026 updates build on the frozen paired program in `app/js/programs/paired-2026-10.js`; a snapshot of the app as it was is on the `archive/program-2026-10-paired` branch.
- **Saved programs**: **Program → Saved programs** keeps whole programs to switch between. *Restore* saves the current program first (unless it's already saved), converts the saved one to your units, and brings back its own day notes. Exercises keep their ids, so history and progression carry over either way. *Save current program* keeps a copy under a name you choose.
- **Prefill**: each set's weight comes from last time on the same day if there is one (Monday's leg press is heavier than Friday's), otherwise from the latest session of any day. Reps stay blank; the greyed placeholder shows last time's reps. The first tap on − or + fills that number in.
- **Double progression**: if every set last time reached `repMax` (with at least the programmed number of sets), weights prefill at `+increment` and an **↑ Add 5 lb** badge appears. Deload sessions don't count as the basis. It's only a prefill, so you can always change it.
- **Weight stepper**: the card's −/+ changes all *unticked* sets. Typing a weight in one set carries it to later unticked sets that had the same value.
- **Shared exercises**: exercises with the same `id` share history. Name, cue and load are the same everywhere; sets, rep range, rest and pair belong to each day, so editing them on Monday leaves Friday alone. In the program editor, add an exercise from the *Exercise* dropdown to reuse it on another day.
- **Swap vs. rename**: *Edit* keeps the id, so history continues. *Swap* creates a new exercise, and the old history stays under the old id.
- **Swap mid-workout**: each exercise card has **⇄ Swap**. Pick a known exercise or enter a new one. It applies to this workout only, unless you tick *Also replace it in the program*. An untouched exercise is replaced in place. One that already has logged sets is kept, and the new one is added after it.
- **Add or remove mid-workout**: **+ Add exercise** at the bottom of a session adds a known exercise or a new one, at the end, at the start or after any exercise; it's prefilled from its own history. Each exercise card's **✕** removes it from the workout (today's sets for it go; earlier history stays). Both apply to this workout only, unless you tick *Also add it to* / *Also remove it from* the day's program.
- **Edit mid-workout**: each exercise card has **✎ Edit** to change its name, cue, load type, sets, rep range, rest, increment and reps-per-side. It keeps the same id, so history and progression continue. It applies to this workout only, unless you tick *Also save to the program*: name, cue and load change on every day the exercise appears on, sets, reps and rest on this day only. Lowering sets removes only empty sets from the end; sets with reps or a tick are kept. In a deload session the Sets field is today's count, and the program gets one more.
- **Deload**: with a training plan, the plan's deload week (Phase 1: week 6) makes every session a deload automatically and the 6-week banner stays off. Without one: after 6 weeks (counted from the last deload, or from your first session), a banner offers *Start deload week* (7 days, one set less per exercise) or *Deload done* (resets the counter).
- **Autosave**: every input is saved as you type. An unfinished session reopens where you left it, including the rest timer and scroll position.
- **Rest timer**: ticking a set starts it, counting that exercise's rest. After the last set it names the next exercise. It vibrates where supported (not on iOS), beeps (optional; iOS mutes it with the silent switch), and flashes the bar. While a session is open, Screen Wake Lock keeps the display on where supported.
- **Units**: lb by default; switch to kg in settings. Each session records its unit and is converted for display and suggestions. Program increments convert too (5 lb ↔ 2.5 kg).

## Backup format

The JSON export holds `{ format: "ab-gym-tracker", version: 4, exportedAt, program, settings, sessions, daily }`. `daily` is the daily log by date; importing merges it by date (your days win, gaps are filled), and keeps your plan start, ticked tests and flare state. Version 1–3 files still import: their sessions merge as usual, a `cut` record (from the removed cut tracker) is ignored, and an old A/B program is not applied. Import merges by session id: new sessions are added; sessions that already exist with different content are only replaced if you confirm; a different program is only applied if you confirm. Saved programs travel in `settings.savedPrograms` and merge by id.

The CSV export has columns `date, session, exercise, set, weight, reps, note, unit, deload, location`.
