import type { useForecastChanges } from '@/lib/forecastChanges';
import { useOutdoorDetails } from '@/lib/outdoorDetails';
import { clock } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import type { Forecast, Place } from '@/lib/types';

const hourMs = 3_600_000;

function aqiLabel(value: number) {
  if (value <= 50) return 'Good';
  if (value <= 100) return 'Moderate';
  if (value <= 150) return 'Unhealthy for sensitive groups';
  if (value <= 200) return 'Unhealthy';
  if (value <= 300) return 'Very unhealthy';
  return 'Hazardous';
}

function time(value: string | null | undefined, timeZone: string) {
  return value ? clock(new Date(value), timeZone) : 'Unavailable';
}

export function LookAheadDetails({ place, forecast, change }: { place: Place; forecast: Forecast; change: ReturnType<typeof useForecastChanges> }) {
  const { s } = useSettings();
  const outdoor = useOutdoorDetails(place, forecast.days[0].date, s.showPhotoSky, s.showOutdoorHealth);
  if (!s.showPhotoSky && !s.showOutdoorHealth && !s.showForecastChanges) return null;

  const now = Date.now();
  const sky = outdoor?.data?.sky ?? [];
  const upcomingSky = sky.filter(row => Date.parse(row.at) >= now && Date.parse(row.at) <= now + 24 * hourMs);
  const clear = upcomingSky.filter(row => row.weather_code === 0 || row.weather_code === 1).slice(0, 4);
  const sunset = outdoor?.data?.sun?.sunset;
  const sunDay = outdoor?.data?.sun?.date ? outdoor.data.sun.date === forecast.days[0].date ? 'TODAY' : 'TOMORROW' : '';
  const nearSunset = sunset ? sky.filter(row => Math.abs(Date.parse(row.at) - Date.parse(sunset)) <= hourMs).sort((a, b) => Math.abs(Date.parse(a.at) - Date.parse(sunset)) - Math.abs(Date.parse(b.at) - Date.parse(sunset)))[0] : null;
  const health = outdoor?.data?.health.find(row => Date.parse(row.at) >= now - 30 * 60_000 && Date.parse(row.at) <= now + 90 * 60_000) ?? null;
  const value = (number: number, unit: '°F' | '%' | 'mph') => unit === '°F' ? s.units === 'C' ? `${(((number - 32) * 5) / 9).toFixed(1)}°C` : `${number}°F` : `${number}${unit}`;
  const label = (raw: string) => raw.includes('T')
    ? new Date(raw).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', timeZone: forecast.timeZone })
    : new Date(`${raw}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

  return <section className="look-ahead-details" aria-label="More ways to look ahead">
    <div className="weekend-section-heading"><span>MORE TO EXPLORE</span><strong>Today and the next 24 hours</strong></div>
    <div className="look-ahead-detail-grid">
      {s.showPhotoSky && <article className="look-ahead-detail-card">
        <span className="detail-kicker">PHOTO &amp; SKY</span><h2>Light and clouds</h2>
        {!outdoor ? <p>Loading sun and sky data…</p> : <>
          <div className="detail-feature"><small>EVENING GOLDEN HOUR{sunDay && ` · ${sunDay}`}</small><strong>{outdoor.data?.sun?.goldenStart && outdoor.data.sun.goldenEnd ? `${time(outdoor.data.sun.goldenStart, forecast.timeZone)}–${time(outdoor.data.sun.goldenEnd, forecast.timeZone)}` : 'Unavailable'}</strong></div>
          <div className="detail-pair"><div><small>SUNSET {sunDay}</small><strong>{time(outdoor.data?.sun?.sunset, forecast.timeZone)}</strong></div><div><small>CIVIL DUSK</small><strong>{time(outdoor.data?.sun?.civilDusk, forecast.timeZone)}</strong></div></div>
          <p>{nearSunset?.cloud_cover != null ? `${nearSunset.cloud_cover}% cloud cover forecast for ${time(nearSunset.at, forecast.timeZone)}, near sunset.` : 'Cloud cover near sunset is unavailable.'}</p>
          <p>{upcomingSky.some(row => row.weather_code != null) ? clear.length ? `Clear or mainly clear forecast hours ahead: ${clear.map(row => time(row.at, forecast.timeZone)).join(', ')}.` : 'No clear or mainly clear hours are forecast in the available next 24 hours.' : 'Clear-sky condition forecast is unavailable.'}</p>
          <small className="detail-source">Sun and civil twilight: <a href="https://sunrise-sunset.org/api" target="_blank" rel="noreferrer">Sunrise-Sunset.org</a>. Clouds and sky condition: <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">Open-Meteo forecast</a>. Times are for this location. Checked {outdoor.data?.fetchedAt ? time(outdoor.data.fetchedAt, forecast.timeZone) : 'unavailable'}.</small>
        </>}
      </article>}
      {s.showOutdoorHealth && <article className="look-ahead-detail-card">
        <span className="detail-kicker">OUTDOOR HEALTH</span><h2>UV and air quality</h2>
        {!outdoor ? <p>Loading outdoor health forecasts…</p> : <>
          <div className="detail-pair"><div><small>UV INDEX</small><strong>{health?.uv_index == null ? 'Unavailable' : health.uv_index.toFixed(1)}</strong></div><div><small>U.S. AQI</small><strong>{health?.us_aqi == null ? 'Unavailable' : Math.round(health.us_aqi)}</strong></div></div>
          <p>{health ? `Forecast for ${time(health.at, forecast.timeZone)}.${health.us_aqi == null ? '' : ` Air quality: ${aqiLabel(health.us_aqi)}.`}` : 'No current-hour forecast is available for this location.'}</p>
          <small className="detail-source">Modeled forecasts from <a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noreferrer">Open-Meteo / CAMS ENSEMBLE</a>; these are not local sensor readings. UV is a forecast, and AQI may differ at your exact spot. Checked {outdoor.data?.fetchedAt ? time(outdoor.data.fetchedAt, forecast.timeZone) : 'unavailable'}.</small>
        </>}
      </article>}
      {s.showForecastChanges && <article className="look-ahead-detail-card detail-changes">
        <span className="detail-kicker">WHAT CHANGED?</span><h2>Since your last look</h2>
        {!change.current ? <p>A timestamped forecast is needed before this browser can save a comparison.</p>
          : !change.before ? <p>This browser is saving a baseline for this location. Come back after a fresh forecast to see what changed.</p>
            : Date.parse(change.current.fetchedAt) <= Date.parse(change.before.fetchedAt) ? <p>No newer forecast has been fetched since your last look.</p>
            : change.changes.length ? <ul>{change.changes.map(item => <li key={item.key}><span>{label(item.label.split(' ')[0])} {item.label.slice(item.label.indexOf(' ') + 1)}</span><strong>{value(item.before, item.unit)} → {value(item.after, item.unit)}</strong></li>)}</ul>
              : <p>No comparable temperature, precipitation chance, or wind changes meet the display thresholds yet.</p>}
        <small className="detail-source">Compares the same forecast dates and hours saved in this browser with the current Sky Peek forecast. Shows up to five changes of at least 1°F, 5 daily precipitation-chance points, 2 mph wind, or 10 hourly precipitation-chance points. Earlier forecast: {change.before ? new Date(change.before.fetchedAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: forecast.timeZone }) : 'not saved yet'}.</small>
      </article>}
    </div>
  </section>;
}
