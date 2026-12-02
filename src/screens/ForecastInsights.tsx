import type { OutdoorDetails } from '@/lib/outdoorDetails';
import type { useForecastChanges } from '@/lib/forecastChanges';
import { clock } from '@/lib/format';
import type { Settings } from '@/lib/settings';

type Change = ReturnType<typeof useForecastChanges>;
type Props = { data: OutdoorDetails | null; loading: boolean; timeZone: string; settings: Settings; change: Change; date: string; hour?: string };

const closest = <T extends { at: string }>(rows: T[], at: string) =>
  rows.filter(row => Math.abs(Date.parse(row.at) - Date.parse(at)) <= 60 * 60_000)
    .sort((a, b) => Math.abs(Date.parse(a.at) - Date.parse(at)) - Math.abs(Date.parse(b.at) - Date.parse(at)))[0];

const aqiLabel = (aqi: number) => aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : aqi <= 150 ? 'Unhealthy for sensitive groups' : aqi <= 200 ? 'Unhealthy' : aqi <= 300 ? 'Very unhealthy' : 'Hazardous';

export function ForecastInsights({ data, loading, timeZone, settings, change, date, hour }: Props) {
  if (!settings.showPhotoSky && !settings.showOutdoorHealth && !settings.showForecastChanges) return null;
  const time = (iso: string | null | undefined) => iso ? clock(new Date(iso), timeZone) : 'Unavailable';
  const sun = data?.sun?.date === date ? data.sun : null;
  const sky = hour ? closest(data?.sky ?? [], hour) : sun?.sunset ? closest(data?.sky ?? [], sun.sunset) : null;
  const healthRows = data?.health ?? [];
  const health = hour ? closest(healthRows, hour) : null;
  const peakUv = healthRows.reduce<number | null>((peak, row) => row.uv_index == null ? peak : Math.max(peak ?? 0, row.uv_index), null);
  const peakAqi = healthRows.reduce<number | null>((peak, row) => row.us_aqi == null ? peak : Math.max(peak ?? 0, row.us_aqi), null);
  const uv = hour ? health?.uv_index : peakUv;
  const aqi = hour ? health?.us_aqi : peakAqi;
  const changes = change.changes.filter(item => hour ? item.key === `${hour}-pop` : item.key.startsWith(`${date}-`));
  const changed = (value: number, unit: '°F' | '%' | 'mph') => unit === '°F' && settings.units === 'C' ? `${Math.round((value - 32) * 5 / 9)}°C` : `${value}${unit}`;
  const unavailable = loading ? 'Loading…' : 'Unavailable';

  return <div className="forecast-insights" aria-label={hour ? 'Selected hour details' : 'Selected day details'}>
    {settings.showPhotoSky && <div className="forecast-insight">
      <strong>Photo &amp; sky</strong>
      {hour ? <><span>Cloud cover <b>{sky?.cloud_cover == null ? unavailable : `${sky.cloud_cover}%`}</b></span><span>Sky <b>{sky?.weather_code == null ? unavailable : sky.weather_code <= 1 ? 'Clear or mainly clear' : 'Cloudier'}</b></span><span>Golden hour <b>{sun?.goldenStart && sun.goldenEnd ? `${time(sun.goldenStart)}–${time(sun.goldenEnd)}` : unavailable}</b></span></>
        : <><span>Golden hour <b>{sun?.goldenStart && sun.goldenEnd ? `${time(sun.goldenStart)}–${time(sun.goldenEnd)}` : unavailable}</b></span><span>Sunset · dusk <b>{sun?.sunset ? `${time(sun.sunset)} · ${time(sun.civilDusk)}` : unavailable}</b></span><span>Clouds near sunset <b>{sky?.cloud_cover == null ? unavailable : `${sky.cloud_cover}%`}</b></span></>}
      <small>Sun: Sunrise-Sunset.org · Sky: Open-Meteo forecast</small>
    </div>}
    {settings.showOutdoorHealth && <div className="forecast-insight">
      <strong>Outdoor health</strong>
      <span>{hour ? 'UV index' : 'Peak UV'} <b>{uv == null ? unavailable : uv.toFixed(1)}</b></span>
      <span>{hour ? 'U.S. AQI' : 'Highest U.S. AQI'} <b>{aqi == null ? unavailable : `${Math.round(aqi)} · ${aqiLabel(aqi)}`}</b></span>
      <small>Open-Meteo modeled forecast · AQI is not a local reading</small>
    </div>}
    {settings.showForecastChanges && <div className="forecast-insight">
      <strong>What changed?</strong>
      {!change.before ? <span>{change.current ? 'Saving a forecast to compare next time.' : 'Forecast comparison unavailable.'}</span>
        : !change.current || Date.parse(change.current.fetchedAt) <= Date.parse(change.before.fetchedAt) ? <span>No newer forecast yet.</span>
        : changes.length ? changes.map(item => <span key={item.key}>{item.label.split(' ').slice(1).join(' ')} <b>{changed(item.before, item.unit)} → {changed(item.after, item.unit)}</b></span>)
          : <span>No notable change for {hour ? 'this hour' : 'this day'}.</span>}
      <small>Compared with the earlier forecast saved in this browser</small>
    </div>}
  </div>;
}
