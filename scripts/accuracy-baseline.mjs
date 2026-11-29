import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run baseline -- path/to/sky-peek-experiment.jsonl');
  process.exit(1);
}

const records = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((line, index) => {
  try { return JSON.parse(line); }
  catch { throw new Error(`Invalid JSON on line ${index + 1}`); }
});
const forecasts = records.filter(r => r.event_type === 'source_forecast').map(r => r.payload);
const observations = records.filter(r => r.event_type === 'observation').map(r => r.payload);
let asOf = 0;
for (const record of records) {
  const at = Date.parse(record.recorded_at ?? '');
  if (Number.isFinite(at) && at > asOf) asOf = at;
}
const HOUR = 3_600_000;
const truth = new Map();
for (const row of observations) {
  if (!Number.isFinite(row.tempC) || row.availableAt > asOf) continue;
  const id = `${row.scope}|${row.target}`;
  const old = truth.get(id);
  if (!old || row.distanceKm < old.distanceKm) truth.set(id, row);
}

const groups = new Map();
for (const row of forecasts) {
  if (!row || !Number.isFinite(row.target) || !Number.isFinite(row.lead) || !row.scope || !row.fusionVersion || !row.source) continue;
  const id = `${row.scope}|${row.fusionVersion}|${row.lead}`;
  const group = groups.get(id) ?? { scope: row.scope, version: row.fusionVersion, lead: row.lead, forecastHours: new Set(), matchedHours: new Set(), errors: new Map() };
  group.forecastHours.add(row.target);
  if (Number.isFinite(row.tempC) && row.target <= asOf - 2 * HOUR && row.capturedAt <= row.target - row.lead * HOUR && row.availableAt <= row.target - row.lead * HOUR) {
    const observed = truth.get(`${row.scope}|${row.target}`);
    if (observed) {
      group.matchedHours.add(row.target);
      const errors = group.errors.get(row.source) ?? [];
      errors.push(Math.abs(row.tempC - observed.tempC));
      group.errors.set(row.source, errors);
    }
  }
  groups.set(id, group);
}

console.log(`Export: ${file}`);
console.log(`Recorded: ${asOf ? new Date(asOf).toISOString() : 'unknown'}`);
console.log(`Forecast records: ${forecasts.length}; observation records: ${observations.length}`);
for (const group of [...groups.values()].sort((a, b) => `${a.scope}|${a.version}|${a.lead}`.localeCompare(`${b.scope}|${b.version}|${b.lead}`))) {
  console.log(`\n${group.scope} · ${group.version} · ${group.lead}h lead: ${group.forecastHours.size} forecast hours, ${group.matchedHours.size} paired hours`);
  for (const [source, errors] of [...group.errors].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`  ${source}: ${errors.length} cases, MAE ${(errors.reduce((a, b) => a + b, 0) / errors.length).toFixed(2)}°C`);
  }
}
if (!observations.length || ![...groups.values()].some(g => g.matchedHours.size)) {
  console.log('\nNo measured accuracy baseline is available. Keep the app open through completed forecast hours, then export fresh records from /lab.');
  process.exitCode = 2;
}
