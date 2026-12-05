import { acquireCapacity, capacityExceeded } from '@/lib/serverCapacity';

type Hourly = { time?: unknown; cloud_cover?: unknown; weather_code?: unknown; uv_index?: unknown; us_aqi?: unknown };

const numberAt = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null;

function rows(data: unknown, fields: ['cloud_cover', 'weather_code'] | ['uv_index', 'us_aqi']) {
  const hourly = (data as { hourly?: Hourly } | null)?.hourly;
  if (!hourly || !Array.isArray(hourly.time)) return [];
  const firstValues = hourly[fields[0]];
  const secondValues = hourly[fields[1]];
  return hourly.time.slice(0, 48).flatMap((time, index) => {
    if (typeof time !== 'number' || !Number.isFinite(time)) return [];
    const first = numberAt(Array.isArray(firstValues) ? firstValues[index] : null, 0, fields[0] === 'cloud_cover' ? 100 : 30);
    const second = numberAt(Array.isArray(secondValues) ? secondValues[index] : null, 0, fields[1] === 'weather_code' ? 99 : 500);
    return [{ at: new Date(time * 1000).toISOString(), [fields[0]]: first, [fields[1]]: second }];
  });
}

async function getJson(url: string, seconds: number): Promise<unknown> {
  const response = await fetch(url, { next: { revalidate: seconds }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Outdoor data feed returned ${response.status}`);
  return response.json();
}

export function forecastDateAllowed(date: string, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const day = Date.parse(`${date}T12:00:00Z`);
  return Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === date
    && day >= now - 3 * 86_400_000 && day < now + 17 * 86_400_000;
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const lat = Number(query.get('lat')), lon = Number(query.get('lon'));
  const date = query.get('date') ?? '';
  if (!query.has('lat') || !query.has('lon') || !Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180 || !forecastDateAllowed(date)) {
    return Response.json({ error: 'Invalid place or date' }, { status: 400 });
  }

  const release = acquireCapacity('outdoor');
  if (!release) return capacityExceeded();
  try {
    const coordinates = `latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}`;
    const photo = query.get('photo') !== '0';
    const healthEnabled = query.get('health') !== '0';
    const dateRange = `&start_date=${date}&end_date=${date}&timezone=auto`;
    const [sun, sky, health] = await Promise.allSettled([
      photo ? getJson(`https://api.sunrise-sunset.org/v2?lat=${lat.toFixed(4)}&lng=${lon.toFixed(4)}&date_start=${date}&date_end=${date}`, 86400) : Promise.resolve(null),
      photo ? getJson(`https://api.open-meteo.com/v1/forecast?${coordinates}&hourly=cloud_cover,weather_code${dateRange}&timeformat=unixtime`, 1800) : Promise.resolve(null),
      healthEnabled ? getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${coordinates}&hourly=uv_index,us_aqi${dateRange}&timeformat=unixtime`, 1800) : Promise.resolve(null),
    ]);

    type SunDay = { date?: string; sunset?: unknown; civil_twilight_end?: unknown; golden_hour?: { evening?: { begin?: unknown; end?: unknown } } };
    const sunResponse = sun.status === 'fulfilled' ? sun.value as { days?: SunDay[] } | null : null;
    const sunValues = Array.isArray(sunResponse?.days) ? sunResponse.days.find(day => day?.date === date) ?? null : null;
    const validTime = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
    return Response.json({
      fetchedAt: new Date().toISOString(),
      sun: sunValues ? { date: sunValues.date, sunset: validTime(sunValues.sunset), civilDusk: validTime(sunValues.civil_twilight_end), goldenStart: validTime(sunValues.golden_hour?.evening?.begin), goldenEnd: validTime(sunValues.golden_hour?.evening?.end) } : null,
      sky: sky.status === 'fulfilled' ? rows(sky.value, ['cloud_cover', 'weather_code']) : [],
      health: health.status === 'fulfilled' ? rows(health.value, ['uv_index', 'us_aqi']) : [],
    }, { headers: { 'Cache-Control': 'no-store' } });
  } finally { release(); }
}
