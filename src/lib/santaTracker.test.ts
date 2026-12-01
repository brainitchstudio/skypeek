import { describe, expect, it } from 'vitest';
import { isSantaTrackerOpen, lastVisitedStop, parseSantaFeed } from './santaTracker';

const takeoff = Date.UTC(2026, 11, 24, 10);
const during = takeoff + 60_000;

describe('Google Santa feed parsing', () => {
  it('keeps a current position and reported stop information', () => {
    expect(parseSantaFeed({ status: 'OK', now: during, takeoff, duration: 90_000_000,
      location: '35.68,139.69', destinations: [{ city: 'Tokyo', region: 'Japan', location: { lat: 35.68, lng: 139.69 },
        arrival: during - 1, departure: during + 1, presentsDelivered: 12345 }] }, during)).toMatchObject({
      phase: 'traveling', position: { lat: 35.68, lon: 139.69 }, presentsDelivered: 12345,
      stops: [{ city: 'Tokyo', lon: 139.69 }],
    });
  });

  it('does not treat an old or invalid response as live tracking', () => {
    const base = { status: 'OK', now: during, takeoff, duration: 90_000_000, location: '35.68,139.69' };
    expect(parseSantaFeed({ ...base, now: during - 60 * 60_000 }, during)).toBeNull();
    expect(parseSantaFeed({ ...base, location: '999,139.69' }, during)).toBeNull();
    expect(parseSantaFeed({ ...base, takeoff: Date.UTC(2025, 11, 24, 10) }, during)).toBeNull();
  });

  it('uses the latest completed stop and ignores old route data', () => {
    const feed = parseSantaFeed({ status: 'OK', now: during, takeoff, duration: 90_000_000,
      location: '35.68,139.69', destinations: [
        { city: 'Old route', location: { lat: 1, lng: 1 }, arrival: Date.UTC(2025, 11, 24) },
        { city: 'Tokyo', region: 'Japan', location: { lat: 35.68, lng: 139.69 }, arrival: during - 1 },
        { city: 'Dubai', region: 'United Arab Emirates', location: { lat: 25.2, lng: 55.27 }, arrival: during + 60_000 },
      ] }, during);
    expect(feed).not.toBeNull();
    expect(lastVisitedStop(feed!, during)?.city).toBe('Tokyo');
    expect(feed!.stops.map(stop => stop.city)).toEqual(['Tokyo', 'Dubai']);
  });

  it('opens only from Christmas Eve morning to early Christmas morning', () => {
    expect(isSantaTrackerOpen(new Date(takeoff - 1))).toBe(false);
    expect(isSantaTrackerOpen(new Date(takeoff))).toBe(true);
    expect(isSantaTrackerOpen(new Date(Date.UTC(2026, 11, 25, 11, 59, 59)))).toBe(true);
    expect(isSantaTrackerOpen(new Date(Date.UTC(2026, 11, 25, 12)))).toBe(false);
    expect(isSantaTrackerOpen(new Date(Date.UTC(2026, 10, 30)))).toBe(false);
  });
});
