import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { forecastDateAllowed, GET } from './route';
import { acquireCapacity, resetCapacity } from '@/lib/serverCapacity';

beforeEach(() => { resetCapacity(); vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-02T12:00:00Z')); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('rejects dates outside the forecast horizon before any upstream call', () => {
  const now = Date.parse('2026-12-02T12:00:00Z');
  expect(forecastDateAllowed('2026-12-01', now)).toBe(true);
  expect(forecastDateAllowed('2026-12-18', now)).toBe(true);
  expect(forecastDateAllowed('2026-12-19', now)).toBe(false);
  expect(forecastDateAllowed('2025-12-02', now)).toBe(false);
  expect(forecastDateAllowed('2026-02-30', now)).toBe(false);
});

it('rejects excess work before contacting a provider', async () => {
  const releases = Array.from({ length: 4 }, () => acquireCapacity('outdoor'));
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  const response = await GET(new Request('http://localhost/api/outdoor-details?lat=41&lon=-87&date=2026-11-30'));
  expect(response.status).toBe(429);
  expect(fetcher).not.toHaveBeenCalled();
  releases.forEach(release => release?.());
});

it('returns only provider supplied sun, sky, UV, and AQI values', async () => {
  const fetcher = vi.fn(async (url: string) => Response.json(url.includes('sunrise-sunset')
    ? { days: [{ date: '2026-11-30', sunset: '2026-11-30T16:21:00-06:00', civil_twilight_end: '2026-11-30T16:51:00-06:00', golden_hour: { evening: { begin: '2026-11-30T15:47:00-06:00', end: '2026-11-30T16:38:00-06:00' } } }] }
    : url.includes('air-quality') ? { hourly: { time: [1796083200], uv_index: [0], us_aqi: [null] } }
      : { hourly: { time: [1796083200], cloud_cover: [45], weather_code: [2] } }));
  vi.stubGlobal('fetch', fetcher);
  const response = await GET(new Request('http://localhost/api/outdoor-details?lat=41.8781&lon=-87.6298&date=2026-11-30'));
  expect(response.status).toBe(200);
  const data = await response.json();
  expect(data.sun).toMatchObject({ sunset: '2026-11-30T16:21:00-06:00', goldenStart: '2026-11-30T15:47:00-06:00' });
  expect(data.sky[0]).toMatchObject({ cloud_cover: 45, weather_code: 2 });
  expect(data.health[0]).toMatchObject({ uv_index: 0, us_aqi: null });
});

it('keeps a failed feed unavailable and rejects missing coordinates', async () => {
  expect((await GET(new Request('http://localhost/api/outdoor-details?date=2026-11-30'))).status).toBe(400);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('air-quality')) throw new Error('offline');
    return Response.json(url.includes('sunrise-sunset') ? { days: [{ date: '2026-11-30', sunset: null, civil_twilight_end: null }] } : { hourly: {} });
  }));
  const data = await (await GET(new Request('http://localhost/api/outdoor-details?lat=41&lon=-87&date=2026-11-30'))).json();
  expect(data.health).toEqual([]);
  expect(data.sun.sunset).toBeNull();
  expect(data.sky).toEqual([]);
});

it('does not call hidden feature feeds', async () => {
  const fetcher = vi.fn(async (_url: string) => Response.json({ hourly: { time: [], uv_index: [], us_aqi: [] } }));
  vi.stubGlobal('fetch', fetcher);
  const data = await (await GET(new Request('http://localhost/api/outdoor-details?lat=41&lon=-87&date=2026-11-30&photo=0&health=1'))).json();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(String(fetcher.mock.calls[0][0])).toContain('air-quality-api.open-meteo.com');
  expect(data.sun).toBeNull();
  expect(data.sky).toEqual([]);
});
