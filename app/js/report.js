// Weekly check-in report: plain Markdown to paste into a chat with Claude (see
// .claude/skills/checkin). Pure; the app and scripts/checkin.mjs both use it.
// It covers the current plan week and the one before: targets vs done, the
// daily log, every session set by set, weekly sets per muscle group, flare
// state and the phase tests.

import { barHeight, isFinished, performedSets, formatSets, formatTarget, dayTitle, locationOf, clean, convertWeight } from './logic.js';
import {
  planFor, planWeek, weekProgress, volumeDone, volumePlanned, flareState, weekDates, dateKey, addDays, MUSCLE_LABELS,
} from './plan.js';

export const REPORT_VERSION = 1;

const fmtDay = (ms) => new Date(ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const yn = (b) => (b ? '✓' : '');
const cell = (v) => (v == null || v === '' ? '' : String(v).replace(/\|/g, '/').replace(/\n/g, ' '));

function sessionLines(s, units, dayNames = {}) {
  const mins = s.finishedAt ? Math.round((s.finishedAt - s.startedAt) / 60000) : null;
  const label = s.plan?.variant ? (s.plan.variant === 'armor1' ? 'Armor 1' : 'Armor 2') : dayNames[s.day] && dayNames[s.day] !== dayTitle(s.day) ? dayNames[s.day] : null;
  const name = label ? `${dayTitle(s.day)} (${label})` : dayTitle(s.day);
  const tags = [locationOf(s), mins != null ? `${mins} min` : null, s.deload ? 'deload' : null,
    s.plan?.flare ? `flare ${s.plan.flare}` : null].filter(Boolean).join(' · ');
  const out = [`### ${fmtDay(s.startedAt)} · ${name} · ${tags}`];
  for (const e of s.entries) {
    const ex = e.target || {};
    const sets = performedSets(e).map((x) => ({
      weight: x.weight == null || x.weight === '' ? null : clean(convertWeight(Number(x.weight), s.unit, units)),
      reps: Number(x.reps),
    }));
    const target = ex.sets ? `[${formatTarget({ ...ex, sets: e.sets.length }, false)}]` : '';
    const done = sets.length ? formatSets(sets, units, ex, cell(barHeight(e))) : 'skipped';
    const top = sets.length && ex.repMax && sets.length >= e.sets.length && sets.every((x) => x.reps >= ex.repMax) ? ' · top of range' : '';
    out.push(`- ${e.name} ${target}: ${done}${top}${e.note?.trim() ? ` · “${cell(e.note.trim())}”` : ''}`);
  }
  return out;
}

function weekSection(plan, wk, { program, sessions, daily, units, location, now }) {
  const info = wk.info;
  const pr = weekProgress(wk, sessions, daily);
  const current = now >= wk.from && now < wk.to;
  const out = [`## Week ${wk.n}${wk.over ? '' : ` of ${wk.of}`}: ${info.title} (${fmtDay(wk.from)} – ${fmtDay(addDays(wk.to, -1))})${current ? ' · in progress' : ''}`];
  out.push('', '**Targets vs done**',
    `- Strength days: ${pr.lifts}/3 · Armor: ${pr.armor}/2`,
    `- Bike: ${pr.bike}/${pr.bikeTarget} min (${info.bike.sessions} × ${info.bike.min}${info.bike.extraText ? ` ${info.bike.extraText}` : ''})${info.intervals ? ` · intervals ${pr.intervals ? 'done' : 'not logged'}` : ''}`,
    `- Long walk/ruck: ${pr.ruck ? `${pr.ruck} min${pr.pack ? `, ${pr.pack} ${units}` : ', no pack'}` : 'not logged'} (target: ${info.saturday.text})`,
    `- Shoulder minimum: ${pr.minDays}/7 days · post-meal walk: ${pr.walkDays}/7 · days logged: ${pr.logged}/7 · shoulder flags: ${pr.flags}`,
    `- This week’s shoulder change: ${info.shoulder}`);

  const rows = weekDates(wk.from).map((k) => [k, daily?.[k]]).filter(([, d]) => d);
  if (rows.length) {
    out.push('', '**Daily log**', '',
      '| Date | Min | Walk | Shoulder AM | Back AM | Pinch | Night | Bike | Walk/ruck | Note |',
      '|---|---|---|---|---|---|---|---|---|---|');
    for (const [k, d] of rows) {
      const bike = d.bike ? `${d.bike}${d.intervals ? ' (int)' : ''}` : '';
      const ruck = d.ruck ? `${d.ruck}${d.pack ? ` @${d.pack}` : ''}` : '';
      out.push(`| ${k.slice(5)} | ${yn(d.min)} | ${yn(d.walk)} | ${cell(d.shoulder)} | ${cell(d.back)} | ${yn(d.pinch)} | ${yn(d.night)} | ${bike} | ${ruck} | ${cell(d.note)} |`);
    }
  }

  const list = sessions.filter((s) => isFinished(s) && s.startedAt >= wk.from && s.startedAt < wk.to)
    .sort((a, b) => a.startedAt - b.startedAt);
  out.push('', '**Sessions**');
  if (!list.length) out.push('- none');
  for (const s of list) out.push('', ...sessionLines(s, units, program?.dayNames));

  const done = volumeDone(sessions, wk.from, wk.to);
  const planned = volumePlanned(program, location, wk);
  out.push('', '**Sets per muscle group** (done / planned this week / Phase target)', '',
    '| Group | Done | Planned | Target |', '|---|---|---|---|');
  for (const [m, label] of Object.entries(MUSCLE_LABELS)) {
    const t = plan.volume[m];
    if (!t && !done[m] && !planned[m]) continue;
    out.push(`| ${label} | ${done[m] || 0} | ${planned[m] || 0} | ${t ? `${t[0]}–${t[1]}` : ''} |`);
  }
  return out;
}

/**
 * The check-in text. data: { program, settings, sessions, daily }. Returns a
 * Markdown string; without an active plan it still lists the last 14 days.
 */
export function buildCheckin({ program, settings, sessions, daily = {} }, now = Date.now()) {
  const units = settings?.units || 'lb';
  const location = settings?.location === 'home' ? 'home' : 'gym';
  const plan = planFor(program);
  const start = plan ? settings?.planStart?.[plan.id] ?? null : null;
  const out = [`# Gym Tracker check-in · ${dateKey(now)}`, ''];
  out.push(`Report v${REPORT_VERSION} · program: ${program?.name || 'unnamed'} · units: ${units} · default location: ${location}`);
  if (!plan || start == null) {
    if (!program?.id) out.push('', 'No training plan active.');
    out.push('', '## Sessions, last 14 days');
    const from = addDays(now, -13);
    for (const s of sessions.filter((x) => isFinished(x) && x.startedAt >= from).sort((a, b) => a.startedAt - b.startedAt)) {
      out.push('', ...sessionLines(s, units, program?.dayNames));
    }
    return out.join('\n') + '\n';
  }
  const wk = planWeek(plan, start, now);
  const fl = flareState(settings?.flare, now);
  out.push(`Plan: ${plan.name} · week 1 began ${dateKey(start)} · now week ${wk.n}${wk.over ? ' (past the last week)' : ` of ${wk.of}`}`);
  out.push(`Flare protocol: ${fl ? `${fl.phase} (day ${fl.day}, since ${dateKey(settings.flare.startedAt)})` : settings?.flare?.startedAt ? `ended (started ${dateKey(settings.flare.startedAt)})` : 'not used'}`);

  const ctx = { program, sessions, daily, units, location, now };
  if (wk.n > 1) out.push('', ...weekSection(plan, planWeek(plan, start, addDays(wk.from, -7)), ctx));
  out.push('', ...weekSection(plan, wk, ctx));

  const ticked = settings?.planTests?.[plan.id] || {};
  out.push('', '## Phase tests', ...plan.tests.map((t) => `- [${ticked[t.id] ? 'x' : ' '}] ${t.text}`));
  return out.join('\n') + '\n';
}
