import type { Metadata } from 'next';
import type { RowDataPacket } from 'mysql2';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { betaAdminCookieName } from '@/lib/betaGate';
import { database } from '@/lib/database';
import { validOwnerSession } from '@/lib/ownerAuth';
import '../../access/access.css';
import './usage.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'SkyPeek usage', robots: { index: false, follow: false } };

type Summary = RowDataPacket & { day: string; event_name: string; event_detail: string; event_count: number };
type Recent = RowDataPacket & { occurred_at: Date; event_name: string; event_detail: string; app_version: string };
type Operation = RowDataPacket & { source_name: string; outcome: string; requests: number; elapsed_ms: number };

export default async function UsagePage() {
  let authorized = false;
  try { authorized = await validOwnerSession((await cookies()).get(betaAdminCookieName())?.value); }
  catch { /* Database failure closes owner access. */ }
  if (!authorized) redirect('/admin');

  let summaries: Summary[] = [];
  let recent: Recent[] = [];
  let operations: Operation[] = [];
  let unavailable = false;
  try {
    const [daily] = await database().execute<Summary[]>(
      'SELECT DATE_FORMAT(day, \'%Y-%m-%d\') AS day, event_name, event_detail, event_count FROM usage_daily WHERE day >= UTC_DATE() - INTERVAL 29 DAY ORDER BY day DESC, event_count DESC LIMIT 1000',
    );
    const [events] = await database().execute<Recent[]>(
      'SELECT occurred_at, event_name, event_detail, app_version FROM usage_events ORDER BY occurred_at DESC LIMIT 50',
    );
    const [activity] = await database().execute<Operation[]>(
      'SELECT source_name, outcome, SUM(request_count) AS requests, SUM(elapsed_ms_sum) AS elapsed_ms FROM operational_counters WHERE hour_start >= UTC_TIMESTAMP() - INTERVAL 24 HOUR GROUP BY source_name, outcome ORDER BY source_name, outcome LIMIT 100',
    );
    summaries = daily;
    recent = events;
    operations = activity;
  } catch { unavailable = true; }

  const totals = new Map<string, number>();
  for (const row of summaries) {
    const label = row.event_detail ? `${row.event_name} · ${row.event_detail}` : row.event_name;
    totals.set(label, (totals.get(label) ?? 0) + Number(row.event_count));
  }
  return <main className="access-page"><article className="access-card usage-card">
    <p className="access-eyebrow">SKY PEEK · OWNER</p>
    <h1>Opt-in usage</h1>
    <p><a href="/admin">← Owner tools</a></p>
    {unavailable ? <p role="alert">Usage data is temporarily unavailable.</p> : <>
      <p>Counts cover the last 30 UTC days and only visitors who opted in. “Feature available” means it was shown in an eligible view; “feature used” means someone acted on it. Counts are interactions, not unique visitors. No locations, searches, weather values, or provider keys are recorded.</p>
      <h2>Event counts</h2>
      {totals.size ? <div className="usage-table-wrap"><table><thead><tr><th scope="col">Event</th><th scope="col">Count</th></tr></thead><tbody>{[...totals].sort((a, b) => b[1] - a[1]).map(([label, count]) => <tr key={label}><td>{label}</td><td>{count}</td></tr>)}</tbody></table></div> : <p>No usage events yet.</p>}
      <h2>Daily trend</h2>
      <div className="usage-table-wrap"><table><thead><tr><th scope="col">UTC day</th><th scope="col">Event</th><th scope="col">Count</th></tr></thead><tbody>{summaries.map(row => <tr key={`${row.day}:${row.event_name}:${row.event_detail}`}><td>{row.day}</td><td>{row.event_name}{row.event_detail && ` · ${row.event_detail}`}</td><td>{row.event_count}</td></tr>)}</tbody></table></div>
      <h2>Recent events</h2>
      <p>Limited to 50. The temporary session identifier is never displayed.</p>
      <div className="usage-table-wrap"><table><thead><tr><th scope="col">UTC time</th><th scope="col">Event</th><th scope="col">Version</th></tr></thead><tbody>{recent.map((row, i) => <tr key={i}><td>{new Date(row.occurred_at).toISOString()}</td><td>{row.event_name}{row.event_detail && ` · ${row.event_detail}`}</td><td>{row.app_version}</td></tr>)}</tbody></table></div>
      <h2>Server route activity</h2>
      <p>Last 24 hours. Completed work and capacity rejections are aggregate counts. Collection is best effort and may omit activity during database outages or process restarts.</p>
      <div className="usage-table-wrap"><table><thead><tr><th scope="col">Route</th><th scope="col">Outcome</th><th scope="col">Requests</th></tr></thead><tbody>{operations.map(row => <tr key={`${row.source_name}:${row.outcome}`}><td>{row.source_name}</td><td>{row.outcome}</td><td>{row.requests}</td></tr>)}</tbody></table></div>
    </>}
  </article></main>;
}
