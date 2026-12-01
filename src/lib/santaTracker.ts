export type SantaPoint = { lat: number; lon: number };
export type SantaStop = SantaPoint & {
  city: string;
  region?: string;
  arrival?: number;
  departure?: number;
  presentsDelivered?: number;
};
export type SantaFeed = {
  phase: 'waiting' | 'traveling' | 'complete';
  position: SantaPoint | null;
  observedAt: number;
  takeoff: number;
  duration: number;
  stops: SantaStop[];
  presentsDelivered: number | null;
};

export function lastVisitedStop(feed: SantaFeed, at = Date.now()): SantaStop | null {
  return feed.stops.reduce<SantaStop | null>((latest, stop) =>
    stop.arrival !== undefined && stop.arrival <= at && (!latest || stop.arrival > (latest.arrival ?? 0)) ? stop : latest, null);
}

/** Christmas Eve 10:00 UTC through Christmas morning 12:00 UTC (4 a.m.–6 a.m. CST). */
export function isSantaTrackerOpen(at = new Date()): boolean {
  const year = at.getUTCFullYear();
  return at.getTime() >= Date.UTC(year, 11, 24, 10) && at.getTime() < Date.UTC(year, 11, 25, 12);
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function point(value: unknown): SantaPoint | null {
  const coordinates = typeof value === 'string' ? value.split(',').map(Number) : null;
  const object = record(value);
  const lat = coordinates?.[0] ?? object?.lat;
  const lon = coordinates?.[1] ?? object?.lng ?? object?.lon;
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90
    && typeof lon === 'number' && Number.isFinite(lon) && lon >= -180 && lon <= 180 ? { lat, lon } : null;
}

function timestamp(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

/** The upstream endpoint is undocumented. Reject stale or malformed responses instead of labeling them live. */
export function parseSantaFeed(value: unknown, currentTime = Date.now()): SantaFeed | null {
  const data = record(value);
  if (!data || data.status !== 'OK') return null;
  const observedAt = timestamp(data.now);
  const takeoff = timestamp(data.takeoff);
  const duration = timestamp(data.duration);
  if (!observedAt || !takeoff || !duration || Math.abs(currentTime - observedAt) > 30 * 60_000
    || new Date(takeoff).getUTCFullYear() !== new Date(currentTime).getUTCFullYear()) return null;
  const phase = currentTime < takeoff ? 'waiting' : currentTime >= takeoff + duration ? 'complete' : 'traveling';
  const position = point(data.location);
  if (phase === 'traveling' && !position) return null;

  const stops = (Array.isArray(data.destinations) ? data.destinations : []).slice(0, 500).flatMap((item): SantaStop[] => {
    const stop = record(item);
    const coordinates = point(stop?.location);
    if (!stop || !coordinates || typeof stop.city !== 'string' || !stop.city.trim()) return [];
    return [{ ...coordinates, city: stop.city.slice(0, 100),
      region: typeof stop.region === 'string' ? stop.region.slice(0, 100) : undefined,
      arrival: timestamp(stop.arrival), departure: timestamp(stop.departure),
      presentsDelivered: typeof stop.presentsDelivered === 'number' && Number.isFinite(stop.presentsDelivered) && stop.presentsDelivered >= 0
        ? stop.presentsDelivered : undefined }];
  }).filter(stop => stop.arrival === undefined || new Date(stop.arrival).getUTCFullYear() === new Date(currentTime).getUTCFullYear());
  const visited = stops.filter(stop => stop.arrival !== undefined && stop.arrival <= currentTime);
  return { phase, position, observedAt, takeoff, duration, stops,
    presentsDelivered: visited.at(-1)?.presentsDelivered ?? null };
}
