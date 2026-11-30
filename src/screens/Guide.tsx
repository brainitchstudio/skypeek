import { ArrowRight, BookOpen, CloudRain, RadioTower, SearchCheck } from 'lucide-react';
import { clock, temp } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { PROVIDER_NAMES } from '@/weather/service';
import type { ScreenProps } from './shared';

const sections = [
  ['guide-example', 'A live example'],
  ['guide-forecast', 'Building a forecast'],
  ['guide-radar', 'Reading radar'],
  ['guide-sources', 'Source directory'],
] as const;

function External({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer">{children}<span aria-hidden="true"> ↗</span></a>;
}

export function GuideScreen({ weather, place, nav }: ScreenProps) {
  const { s } = useSettings();
  const forecast = weather.forecast;
  const zone = forecast?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = weather.now;
  const hour = forecast?.hours[0];
  const day = forecast?.days[0];
  const currentKind = now?.kind === 'observation' ? 'Station observation' : now?.kind === 'analysis' ? 'Provider analysis' : now?.kind === 'forecast' ? 'Hourly forecast fallback' : 'Unavailable';
  const currentSource = now?.sources.map(source => PROVIDER_NAMES[source]).join(', ') || 'Unavailable';
  const hourSource = hour?.sources?.map(source => PROVIDER_NAMES[source.provider]).join(', ') || 'Unavailable';
  const rainMeaning = hour?.popKind === 'rain' ? 'rain only, one hour' : hour?.popKind === '3h' ? 'any precipitation, three hours' : 'any precipitation, one hour';

  return <div className="screen guide">
    <div className="guide-shell">
      <header className="guide-hero">
        <span className="guide-eyebrow"><BookOpen size={17} aria-hidden="true" /> THE SKY PEEK FIELD GUIDE</span>
        <h1>How this forecast<br /><em>comes together.</em></h1>
        <p>Follow a weather value from its source to your screen. Then learn what the radar can show, what it cannot, and where to check the original data.</p>
        <div className="guide-hero-actions"><button type="button" onClick={() => nav('hourly')}>Inspect an hour <ArrowRight size={17} aria-hidden="true" /></button><button type="button" onClick={() => nav('radar')}>Open radar <ArrowRight size={17} aria-hidden="true" /></button></div>
      </header>

      <nav className="guide-jump" aria-label="On this page">{sections.map(([id, label]) => <button type="button" key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start' })}>{label}</button>)}</nav>

      <section id="guide-example" className="guide-section">
        <div className="guide-section-title"><span>01 / THIS LOCATION</span><h2>Trace the forecast on your screen</h2><p>These examples use the data currently loaded for {place.name}. They change when you switch places or refresh the forecast.</p></div>
        <div className="guide-example-grid">
          <article><span>RIGHT NOW</span><strong>{now ? temp(now.tempF, s.units) : '—'}</strong><h3>{currentKind}</h3><p>{now ? `${currentSource}${now.stationId ? ` · ${now.stationId}` : ''} · ${clock(new Date(now.at), zone)}` : 'Current conditions are unavailable.'}</p></article>
          <article><span>NEXT SHOWN HOUR</span><strong>{hour ? temp(hour.tempF, s.units) : '—'}</strong><h3>Hourly forecast</h3><p>{hour ? `${hourSource} · ${clock(new Date(hour.start), zone)}` : 'The hourly forecast is unavailable.'}</p></article>
          <article><span>RAIN CHANCE</span><strong>{hour?.pop == null ? '—' : `${hour.pop}%`}</strong><h3>{hour?.pop == null ? 'Unavailable' : rainMeaning}</h3><p>{hour ? 'The chance refers to a defined period at this location. It does not promise rain or a dry hour.' : 'No comparable hourly chance is available.'}</p></article>
          <article><span>DAILY HIGH</span><strong>{day ? `${day.hiEstimated ? '~' : ''}${temp(day.hiF, s.units)}` : '—'}</strong><h3>{day?.hiEstimated ? 'Estimated from available hours' : 'Daily forecast'}</h3><p>{day ? `Text: ${day.source ?? 'source unavailable'}${day.highFrom ? ` · High: ${day.highFrom}` : ''}` : 'The daily forecast is unavailable.'}</p></article>
        </div>
        <div className="guide-callout"><SearchCheck size={22} aria-hidden="true" /><p><strong>Why a source name is not a blend:</strong> Sky Peek may use different providers for temperature, wind, and rain chance. An hour’s source label is not a field-by-field breakdown. A connected provider is not necessarily the source of every value.</p></div>
        {!!weather.sources.length && <div className="guide-status"><h3>Feeds for this location</h3><div>{weather.sources.map(source => <p key={source.provider}><strong>{source.name}</strong><span>{source.role}</span><small>{source.note}</small></p>)}</div><small>Feed status shows availability, not which source won a particular field.</small></div>}
      </section>

      <section id="guide-forecast" className="guide-section">
        <div className="guide-section-title"><span>02 / FORECAST</span><h2>From provider to prediction</h2><p>Sky Peek keeps observations, forecasts, and official alerts distinct. It checks meaning and freshness before showing a forecast value.</p></div>
        <ol className="guide-flow">
          <li><b>1</b><div><h3>Collect</h3><p>The National Weather Service supplies the U.S. baseline: hourly and daily forecasts, nearby station observations, and a separate alert feed. Verified optional connections can add OpenWeather, Tomorrow.io, or WeatherAPI data. Open-Meteo extends the 10 Day outlook where NWS days end.</p></div></li>
          <li><b>2</b><div><h3>Translate and check</h3><p>Provider responses become common units and time slots. Sky Peek rejects impossible values, expired data, and future-dated reports. A rain-only chance is kept separate from a chance of any precipitation; a three-hour chance is labeled as such.</p></div></li>
          <li><b>3</b><div><h3>Choose each field</h3><p>Eligible sources are compared using a starting source preference and how fresh the data is. One source supplies each displayed value; Sky Peek does not average competing temperatures into a new forecast. These preferences are product assumptions, not proof that one provider is more accurate.</p></div></li>
          <li><b>4</b><div><h3>Show context</h3><p>A valid nearby observation takes priority for “now.” Otherwise Sky Peek uses a current analysis, then an hourly forecast. Missing hours stay marked unavailable. Short gaps may be interpolated for continuous measurements, never for rain probability or gust peaks. Low agreement, stale data, and estimated daily highs are labeled.</p></div></li>
        </ol>
        <div className="guide-terms"><article><CloudRain size={24} aria-hidden="true" /><h3>What does 40% rain mean?</h3><p>It is the forecast chance of measurable precipitation at a point during the stated period. It is not “rain for 40% of the hour.” Always read whether the displayed chance covers one hour, three hours, rain only, or the whole day.</p><External href="https://www.weather.gov/lmk/pops">NWS probability explainer</External></article><article><SearchCheck size={24} aria-hidden="true" /><h3>Why can the answer change?</h3><p>New observations, new model runs, and provider updates change the available evidence. The What changed? card compares matching dates and hours saved in this browser. The Lab compares past forecasts with nearby station readings; neither feature silently changes source selection.</p><button type="button" onClick={() => nav('days')}>Open Look Ahead <ArrowRight size={15} aria-hidden="true" /></button></article></div>
      </section>

      <section id="guide-radar" className="guide-section">
        <div className="guide-section-title"><span>03 / RADAR</span><h2>Read the scan, then read the time</h2><p>The radar map brings several kinds of information together. The timestamp and source label tell you what the imagery actually represents.</p></div>
        <div className="guide-radar-grid">
          <article><span>OBSERVED IMAGE</span><h3>Reflectivity</h3><p>NOAA national or station radar shows returned signal strength in dBZ. Stronger echoes can indicate heavier precipitation, but dBZ is not a rain total. Empty areas can also mean no coverage. RainViewer is an alternate imagery source.</p></article>
          <article><span>STATION PRODUCT</span><h3>Velocity</h3><p>Station velocity measures motion toward or away from that radar along its beam. It is not surface wind speed and does not show every part of a wind vector. Compare it with reflectivity and official warning information.</p></article>
          <article><span>MODEL FORECAST</span><h3>HRRR simulated radar</h3><p>After the latest observed scan, Sky Peek can show NOAA HRRR forecast reflectivity frames. The run time and forecast lead are labeled. A model image is a possible future, not a radar observation.</p></article>
          <article><span>OTHER LAYERS</span><h3>Different clocks</h3><p>Historical storm outlines are aligned to a selected radar frame when a report is close enough in time. NWS alerts and lightning information are live overlays. SpotCheck arrival times extrapolate reported storm motion and are estimates, not warnings.</p></article>
        </div>
        <div className="guide-callout"><RadioTower size={22} aria-hidden="true" /><p><strong>For storm chasing:</strong> use Sky Peek to inspect sources and trends, then follow official NWS warnings and local guidance for safety decisions. Radar scans, model frames, storm reports, and lightning layers have different ages and limits.</p></div>
        <div className="guide-practice"><h3>Try this on the map</h3><ol><li>Jump to the latest observed scan. Read its source and timestamp before interpreting the colors.</li><li>Choose a NOAA station and compare reflectivity with velocity. Look for motion toward or away from that station.</li><li>Step into an HRRR frame. Read the model run and lead time, then compare it with later observed scans when they arrive.</li></ol></div>
        <button type="button" className="guide-inline-action" onClick={() => nav('radar')}>Explore the radar <ArrowRight size={16} aria-hidden="true" /></button>
      </section>

      <section id="guide-sources" className="guide-section guide-sources">
        <div className="guide-section-title"><span>04 / ORIGINAL SOURCES</span><h2>Keep learning at the source</h2><p>These links lead to the organizations and data behind the app. Full map and provider credits remain in Settings.</p></div>
        <div className="guide-source-list">
          <div><strong>National Weather Service</strong><p>U.S. forecasts, station observations, and official alerts.</p><External href="https://www.weather.gov/documentation/services-web-api">NWS data services</External></div>
          <div><strong>NOAA radar</strong><p>National and station reflectivity, plus station velocity products.</p><External href="https://www.weather.gov/mlb/Doppler_Dual_Pol_Weather_Radar">How Doppler radar works</External></div>
          <div><strong>NOAA HRRR</strong><p>Short-range model fields used for clearly marked simulated radar frames.</p><External href="https://rapidrefresh.noaa.gov/hrrr/">About HRRR</External></div>
          <div><strong>Open-Meteo</strong><p>Extended outlook, cloud and sky forecasts, and modeled UV and air quality data.</p><External href="https://open-meteo.com/en/docs">Forecast documentation</External></div>
          <div><strong>Optional forecast connections</strong><p>OpenWeather, Tomorrow.io, and WeatherAPI can add forecasts when you connect a verified key.</p><External href="https://openweathermap.org/api">OpenWeather</External><External href="https://www.tomorrow.io/weather-api/">Tomorrow.io</External><External href="https://www.weatherapi.com/docs/">WeatherAPI</External></div>
          <div><strong>Radar and storm reports</strong><p>RainViewer is alternate imagery. Iowa Mesonet supplies storm reports; NOAA nowCOAST supplies lightning density.</p><External href="https://www.rainviewer.com/">RainViewer</External><External href="https://mesonet.agron.iastate.edu/">Iowa Mesonet</External><External href="https://nowcoast.noaa.gov/">NOAA nowCOAST</External></div>
          <div><strong>Map context</strong><p>OpenStreetMap and OpenFreeMap provide map detail; Esri supplies optional satellite imagery. The map keeps attribution visible.</p><External href="https://www.openstreetmap.org/copyright">OpenStreetMap</External><External href="https://openfreemap.org/">OpenFreeMap</External></div>
          <div><strong>Sun and twilight</strong><p>Sunset, civil dusk, and golden-hour times in Look Ahead.</p><External href="https://sunrise-sunset.org/api">Sunrise-Sunset.org</External></div>
        </div>
        <button type="button" className="guide-inline-action" onClick={() => nav('settings', { setTab: 'data' })}>View all data credits <ArrowRight size={16} aria-hidden="true" /></button>
      </section>
    </div>
  </div>;
}
