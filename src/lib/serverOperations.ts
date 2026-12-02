import { database, databaseConfigured } from './database';

type Counter = { hour: string; source: string; outcome: 'completed' | 'limited'; count: number; elapsed: number };
const pending = new Map<string, Counter>();
let timer: ReturnType<typeof setTimeout> | null = null;

function enqueue(hour: string, source: string, outcome: Counter['outcome'], elapsed: number) {
  const key = `${hour}:${source}:${outcome}`;
  const current = pending.get(key) ?? { hour, source, outcome, count: 0, elapsed: 0 };
  current.count++;
  current.elapsed += Math.max(0, Math.min(60_000, Math.round(elapsed)));
  pending.set(key, current);
  // A database outage must not grow route metrics without bound.
  while (pending.size > 100) pending.delete(pending.keys().next().value!);
  if (!timer) {
    timer = setTimeout(() => { timer = null; void flushOperations(); }, 30_000);
    timer.unref?.();
  }
}

export function recordServerOperation(source: string, outcome: Counter['outcome'], elapsed = 0, now = Date.now()) {
  if (!databaseConfigured()) return;
  const hour = new Date(Math.floor(now / 3_600_000) * 3_600_000).toISOString().slice(0, 19).replace('T', ' ');
  enqueue(hour, source, outcome, elapsed);
}

export async function flushOperations() {
  if (!databaseConfigured() || !pending.size) return;
  const batch = [...pending.values()];
  pending.clear();
  try {
    for (const item of batch) await database().execute(
      'INSERT INTO operational_counters (hour_start, source_name, outcome, request_count, elapsed_ms_sum) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE request_count = request_count + VALUES(request_count), elapsed_ms_sum = elapsed_ms_sum + VALUES(elapsed_ms_sum)',
      [item.hour, item.source, item.outcome, item.count, item.elapsed],
    );
  } catch {
    // Metrics are best effort. Forecast requests never wait for or fail with this write.
  }
}
