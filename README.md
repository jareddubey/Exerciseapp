# Gym Tracker

An offline-first phone app for three full-body workouts each week. Each gym or home session has a lower-body lift and the physical therapist's upper-body exercises, with one carry a session (six to eight exercises). Workouts and optional symptom check-ins stay on the device.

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
  js/seed.js            three-day gym and home program + settings
  js/plan.js            the training plan: plan week, week rules, flare, shoulder rule, weekly progress, volume
  js/report.js          the weekly check-in report (Markdown)
  js/programs/          earlier programs, frozen (paired, straight sets, Phase 1, five-exercise MWF)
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

- **Schedule**. Start the next Monday, Wednesday or Friday workout, or choose a different day. Gym and Home share the ten-exercise limit (`MAX_EXERCISES`). See [the training plan](docs/training-plan.md).
- **Sets this week**. The home screen counts working sets per major muscle group, Monday to Sunday: done (performed sets in finished workouts) vs planned (the program as it is now, for the selected Gym or Home). Each set counts 1 for the exercise's main muscles (`muscles`) and ½ for its helpers (`helpers`). Cuff work, hangs and carries go in a separate **Rehab & stability** list, in plain sets; exercises marked `stability` count toward no muscle. Set these under **Program → Edit**, or when adding an exercise mid-workout. Exercises stored before helpers existed get their tags by name (`tagsOf` in `plan.js`), and any with no muscles are listed under the card instead of being left out silently. Tap a group to see which exercises count toward it; each exercise in **Program** shows its groups too.
- **Shoulder and back check-in**. Morning scores, pinch and night pain are optional. Shoulder flags pause upper-body load increases. Previous cardio records remain in old backups.
- **Workout logging**. The first unfinished exercise opens automatically. Completing a set records its displayed reps and starts the rest timer. Exercise options hold set editing, swapping and notes.
- **Load types**: each exercise is *Weight*, *Dumbbells* (logged per hand, shown as "lb ea"), *Bodyweight* or *Band* (no weight; note the band in the exercise note), or *Bar height* (no weight; a text box for the bar height, filled in from last time, e.g. incline push-ups). When every set reaches the top of the range, a band shows **↑ Stronger band**, a bar height **↓ Lower the bar**, and a bodyweight exercise with a range **↑ Harder variation**.
- **Reps, seconds, meters or yards**: each exercise counts reps, seconds (holds such as dead hangs) or distance (carries, in meters or, with `distUnit: 'yd'`, yards). An exercise's `startWeight` fills in its first session before there's any history. The −/+ buttons move seconds and meters by 5.
- **Program updates**: changes to the default program ship as one-time updates (`app/js/updates.js`) that run on launch and show a home-screen notice. Small updates work by exercise id and offer **Undo**; the 3-day redesign replaced the A/B program and has no Undo. The straight-sets update (Nov 2026) replaces the paired program, offers Undo, and saves the paired program under Saved programs. The lower-body + abs update (Nov 2026) rebuilds Mon/Fri at the gym and Wed at home. The Phase 1 update (Nov 2026) replaces the straight-sets program with the plan-driven Phase 1 program, saves the old one under Saved programs and offers Undo; the straight-sets program is frozen in `app/js/programs/straight-sets-2026-11.js`. The Oct 2026 updates build on the frozen paired program in `app/js/programs/paired-2026-10.js`; a snapshot of the app as it was is on the `archive/program-2026-10-paired` branch. The PT upper-body update (Dec 2026) replaces the five-exercise MWF program (frozen in `app/js/programs/full-body-mwf-2026-12.js`), saves it under Saved programs and offers Undo. The suitcase-carry update (Dec 2026) appends the carry to every Mon/Wed/Fri and keeps the rest of the program. The carries/curls update (Dec 2026) keeps one carry a session (suitcase Wed, bottoms-up Mon/Fri) and moves curls to Mon/Fri, removing only those entries.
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
