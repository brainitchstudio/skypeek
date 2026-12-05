import { isSantaTrackerOpen, parseSantaFeed } from '@/lib/santaTracker';
import { acquireCapacity, capacityExceeded } from '@/lib/serverCapacity';

const GOOGLE_SANTA_INFO = 'https://santa-api.appspot.com/info?client=web&language=en&fingerprint=&routeOffset=0&streamOffset=0';

function routeFileUrl(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    try {
      const url = new URL(entry);
      if (url.protocol === 'https:' && url.hostname === 'firebasestorage.googleapis.com'
        && url.pathname === '/v0/b/santa-api.appspot.com/o/route%2Fsanta.json') return entry;
    } catch { /* ignore malformed upstream URLs */ }
  }
  return null;
}

export async function GET() {
  if (!isSantaTrackerOpen()) return Response.json({ error: 'Santa Tracker is closed.' }, { status: 404 });
  const release = acquireCapacity('santa');
  if (!release) return capacityExceeded();
  try {
    const response = await fetch(GOOGLE_SANTA_INFO, { next: { revalidate: 45 }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`Santa feed returned ${response.status}`);
    const info = await response.json() as Record<string, unknown>;
    const routeUrl = routeFileUrl(info.route);
    const journeyStarted = typeof info.takeoff === 'number' && typeof info.duration === 'number'
      && Date.now() >= info.takeoff && Date.now() < info.takeoff + info.duration;
    if (journeyStarted && !Array.isArray(info.destinations) && routeUrl) {
      try {
        const routeResponse = await fetch(routeUrl, { next: { revalidate: 45 }, signal: AbortSignal.timeout(8000) });
        if (routeResponse.ok) {
          const route = await routeResponse.json() as unknown;
          const destinations = Array.isArray(route) ? route : route && typeof route === 'object' && 'destinations' in route ? route.destinations : null;
          if (Array.isArray(destinations)) info.destinations = destinations;
        }
      } catch { /* the latest position can still be shown without a route file */ }
    }
    const feed = parseSantaFeed(info);
    if (!feed) throw new Error('Santa feed was stale or incomplete');
    return Response.json(feed, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Santa tracking data is unavailable right now.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  } finally { release(); }
}
