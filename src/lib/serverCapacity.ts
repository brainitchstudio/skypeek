/** Local process guard for public API work. It never depends on the owner database. */
import { recordServerOperation } from './serverOperations';

export type CapacityScope = 'outdoor' | 'location' | 'geocode' | 'warnings' | 'storms' | 'santa';
type Limit = { minute: number; active: number };
const LIMITS: Record<CapacityScope, Limit> = {
  outdoor: { minute: 90, active: 4 },
  location: { minute: 60, active: 3 },
  geocode: { minute: 30, active: 2 },
  warnings: { minute: 90, active: 4 },
  storms: { minute: 30, active: 2 },
  santa: { minute: 60, active: 2 },
};
const GLOBAL_ACTIVE = 12;
type Window = { minute: number; count: number; active: number };
const windows = new Map<CapacityScope, Window>();
let totalActive = 0;

/** Limits expensive work, including concurrent upstream requests. Null means 429. */
export function acquireCapacity(scope: CapacityScope, now = Date.now()): (() => void) | null {
  const bucket = Math.floor(now / 60_000);
  const state = windows.get(scope) ?? { minute: bucket, count: 0, active: 0 };
  if (state.minute !== bucket) { state.minute = bucket; state.count = 0; }
  windows.set(scope, state);
  const limit = LIMITS[scope];
  if (state.count >= limit.minute || state.active >= limit.active || totalActive >= GLOBAL_ACTIVE) {
    recordServerOperation(scope, 'limited', 0, now);
    return null;
  }
  state.count++;
  state.active++;
  totalActive++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    state.active--;
    totalActive--;
    recordServerOperation(scope, 'completed', Date.now() - now);
  };
}

export function capacityExceeded() {
  return Response.json({ error: 'Service is busy. Try again shortly.' }, {
    status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' },
  });
}

/** Test seam. */
export function resetCapacity() { windows.clear(); totalActive = 0; }
