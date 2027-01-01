// Pure backup helpers: JSON export/import planning and CSV.
import { isFinished, performedSets, locationOf, DAYS, isDayProgram } from './logic.js';

export const EXPORT_FORMAT = 'ab-gym-tracker';
// v4: adds `daily` (the plan's daily log, by date). v3: Mon/Wed/Fri/Armor
// program, no `cut`. v3, v2 (A/B program, `cut`) and v1 files still import;
// their `cut` is ignored and an A/B program isn't applied.
export const EXPORT_VERSION = 4;

export function buildExport({ program, settings, sessions, daily = {} }, now = Date.now()) {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date(now).toISOString(),
    program,
    settings,
    sessions,
    daily,
  };
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Merge two daily logs by date. A day on one side only is taken as is; a day
 * on both keeps mine and fills fields mine doesn't have from theirs.
 * Returns { daily, added } where added counts days new to mine or filled in.
 */
export function mergeDaily(mine, theirs) {
  const out = { ...(mine || {}) };
  let added = 0;
  for (const [k, d] of Object.entries(theirs || {})) {
    if (!DATE_KEY.test(k) || !d || typeof d !== 'object') continue;
    const merged = { ...d, ...(out[k] || {}) };
    if (JSON.stringify(merged) !== JSON.stringify(out[k])) added++;
    out[k] = merged;
  }
  return { daily: out, added };
}

const SESSION_DAYS = new Set(['A', 'B', ...DAYS]);

function validSession(s) {
  return (
    s && typeof s.id === 'string' && SESSION_DAYS.has(s.day) &&
    typeof s.startedAt === 'number' && Array.isArray(s.entries)
  );
}

function validProgram(p) {
  if (!p) return false;
  const keys = isDayProgram(p) ? DAYS : ['A', 'B'];
  const lists = keys.map((k) => p[k]);
  if (p.home != null) lists.push(...keys.map((k) => p.home[k]));
  return lists.every(Array.isArray) &&
    lists.flat().every((ex) => ex && typeof ex.id === 'string' && typeof ex.name === 'string');
}

/** Parse and validate an export file. Throws with a readable message. */
export function parseImport(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Not a valid JSON file.');
  }
  if (!data || data.format !== EXPORT_FORMAT) throw new Error('This file is not a Gym Tracker backup.');
  if (!Array.isArray(data.sessions)) throw new Error('Backup has no sessions list.');
  const bad = data.sessions.filter((s) => !validSession(s));
  if (bad.length) throw new Error(`Backup contains ${bad.length} malformed session(s).`);
  if (data.program != null && !validProgram(data.program)) throw new Error('Backup program is malformed.');
  if (data.daily != null && (typeof data.daily !== 'object' || Array.isArray(data.daily))) throw new Error('Backup daily log is malformed.');
  return data;
}

const stable = (v) => JSON.stringify(v, (k, val) =>
  val && typeof val === 'object' && !Array.isArray(val)
    ? Object.fromEntries(Object.keys(val).sort().map((key) => [key, val[key]]))
    : val);

/**
 * Merge by session id. New ids are added; ids that exist with different
 * content are reported as conflicts (the caller asks before overwriting).
 */
export function planImport(current, incoming) {
  const byId = new Map(current.map((s) => [s.id, s]));
  const added = [];
  const conflicts = [];
  let identical = 0;
  for (const s of incoming) {
    const mine = byId.get(s.id);
    if (!mine) added.push(s);
    else if (stable(mine) === stable(s)) identical++;
    else conflicts.push(s);
  }
  return { added, conflicts, identical };
}

export function programsEqual(a, b) {
  const strip = (p) => p && { ...Object.fromEntries(DAYS.map((d) => [d, p[d]])), home: p.home ?? null };
  return stable(strip(a)) === stable(strip(b));
}

/** Saved programs from a backup added to mine by id, newest first; malformed ones are skipped. */
export function mergeSavedPrograms(mine, theirs) {
  const list = mine || [];
  const ids = new Set(list.map((x) => x.id));
  const fresh = (Array.isArray(theirs) ? theirs : [])
    .filter((x) => x && typeof x.id === 'string' && !ids.has(x.id) && isDayProgram(x.program) && validProgram(x.program));
  return [...list, ...fresh].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
}

function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function isoDate(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** One row per performed set of each finished session, oldest first. */
export function toCSV(sessions) {
  const rows = [['date', 'session', 'exercise', 'set', 'weight', 'reps', 'note', 'unit', 'deload', 'location', 'bar height']];
  const list = sessions.filter(isFinished).sort((a, b) => a.startedAt - b.startedAt);
  for (const s of list) {
    for (const e of s.entries) {
      const sets = performedSets(e);
      if (!sets.length && e.note) {
        rows.push([isoDate(s.startedAt), s.day, e.name, '', '', '', e.note, s.unit, s.deload ? 1 : 0, locationOf(s), e.height || '']);
      }
      sets.forEach((set, i) => {
        rows.push([
          isoDate(s.startedAt), s.day, e.name, i + 1,
          set.weight ?? '', set.reps, e.note || '', s.unit, s.deload ? 1 : 0, locationOf(s), e.height || '',
        ]);
      });
    }
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
