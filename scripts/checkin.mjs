#!/usr/bin/env node
// Print the weekly check-in report from a JSON backup (Settings & backup →
// Export backup), the same report the app's "Weekly check-in for Claude"
// screen shows.
//
//   node scripts/checkin.mjs path/to/gym-tracker-YYYY-MM-DD.json [YYYY-MM-DD]
//
// The optional date is "today" for the report (default: the backup's export
// date). Never commit a backup or a report: the repository is public.
import { readFileSync } from 'node:fs';
import { parseImport } from '../app/js/backup.js';
import { buildCheckin } from '../app/js/report.js';
import { DEFAULT_SETTINGS } from '../app/js/seed.js';

const [file, date] = process.argv.slice(2);
if (!file) {
  console.error('Usage: node scripts/checkin.mjs <backup.json> [YYYY-MM-DD]');
  process.exit(2);
}
const data = parseImport(readFileSync(file, 'utf8'));
const now = date ? new Date(`${date}T20:00:00`).getTime() : Date.parse(data.exportedAt) || Date.now();
process.stdout.write(buildCheckin({
  program: data.program,
  settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) },
  sessions: data.sessions,
  daily: data.daily || {},
}, now));
