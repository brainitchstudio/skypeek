import mysql from 'mysql2/promise';

const uri = process.env.SKY_PEEK_DATABASE_URL;
if (!uri) throw new Error('Set SKY_PEEK_DATABASE_URL before pruning');
function days(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 7 || value > 365) throw new Error(`Invalid ${name}`);
  return value;
}
const rawDays = days('SKY_PEEK_RAW_EVENT_DAYS', 30);
const summaryDays = days('SKY_PEEK_SUMMARY_DAYS', 90);
const db = await mysql.createConnection(uri);
try {
  for (const [table, column, keep] of [
    ['usage_events', 'occurred_at', rawDays],
    ['usage_daily', 'day', summaryDays],
    ['operational_counters', 'hour_start', summaryDays],
    ['usage_ingest_windows', 'bucket_start', 7],
    ['owner_challenges', 'expires_at', 7],
  ]) {
    let count = 0;
    while (true) {
      const [result] = await db.query(`DELETE FROM ${table} WHERE ${column} < DATE_SUB(NOW(), INTERVAL ? DAY) LIMIT 1000`, [keep]);
      count += result.affectedRows;
      if (result.affectedRows < 1000) break;
    }
    process.stdout.write(`${table}: ${count} expired rows removed\n`);
  }
} finally { await db.end(); }
