import { ArrowRight, BookOpen, CloudRain, RadioTower, SearchCheck } from 'lucide-react';
import { clock, temp } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { PROVIDER_NAMES } from '@/weather/service';
import type { ScreenProps } from './shared';

const sections = [
  ['guide-example', 'Your location'],
  ['guide-forecast', 'Forecasts'],
  ['guide-radar', 'Radar'],
  ['guide-sources', 'Data sources'],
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
        <span className="guide-eyebrow"><BookOpen size={17} aria-hidden="true" /> HOW SKY PEEK WORKS</span>
        <h1>Where the weather<br /><em>comes from.</em></h1>
        <p>Here’s which data Sky Peek uses, how it chooses a forecast value, and what the radar layers mean. The examples below use {place.name}.</p>
        <div className="guide-hero-actions"><button type="button" onClick={() => nav('hourly')}>Inspect an hour <ArrowRight size={17} aria-hidden="true" /></button><button type="button" onClick={() => nav('radar')}>Open radar <ArrowRight size={17} aria-hidden="true" /></button></div>
      </header>

      <nav className="guide-jump" aria-label="On this page">{sections.map(([id, label]) => <button type="button" key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start' })}>{label}</button>)}</nav>

      <section id="guide-example" className="guide-section">
        <div className="guide-section-title"><span>01 / YOUR LOCATION</span><h2>What Sky Peek is showing now</h2><p>These values come from the forecast currently loaded for {place.name}.{weather.updatedAt ? ` Forecast data was last fetched at ${clock(weather.updatedAt, zone)}.` : ''}{weather.staleSince ? ' The forecast may be out of date.' : ''}</p></div>
        <div className="guide-example-grid">
          <article><span>CURRENT CONDITIONS</span><strong>{now ? temp(now.tempF, s.units) : '—'}</strong><h3>{currentKind}</h3><p>{now ? `${currentSource}${now.stationId ? ` · station ${now.stationId}${now.distanceKm != null ? `, about ${s.units === 'C' ? `${Math.round(now.distanceKm)} km` : `${Math.round(now.distanceKm * 0.621)} mi`} away` : ''}` : ''} · ${clock(new Date(now.at), zone)}` : 'Current conditions are unavailable.'}</p></article>
          <article><span>FIRST AVAILABLE HOUR</span><strong>{hour ? temp(hour.tempF, s.units) : '—'}</strong><h3>Hourly forecast</h3><p>{hour ? `Listed source: ${hourSource} · ${clock(new Date(hour.start), zone)}` : 'The hourly forecast is unavailable.'}</p></article>
          <article><span>CHANCE OF PRECIPITATION</span><strong>{hour?.pop == null ? '—' : `${hour.pop}%`}</strong><h3>{hour?.pop == null ? 'Unavailable' : rainMeaning}</h3><p>{hour?.pop == null ? 'No usable chance is available for this hour.' : 'This is a chance for the stated period at a point, not a promise that rain will start or stop at a certain time.'}</p></article>
          <article><span>{day?.short === 'Today' ? 'TODAY’S HIGH' : 'FIRST FORECAST HIGH'}</span><strong>{day?.hiF == null ? '—' : `${day.hiEstimated ? '~' : ''}${temp(day.hiF, s.units)}`}</strong><h3>{day?.hiF == null ? 'Unavailable' : day.hiEstimated ? 'Estimated from available hours' : 'Daily forecast'}</h3><p>{day?.hiF == null ? 'No daily high is available.' : `Forecast text: ${day.source ?? 'source unavailable'} · High: ${day.highFrom ?? day.source ?? 'source unavailable'}`}</p></article>
        </div>
        <div className="guide-callout"><SearchCheck size={22} aria-hidden="true" /><p><strong>One label does not cover every number.</strong> Sky Peek can take temperature, wind, and precipitation chance from different eligible sources. The hourly source line is not a field-by-field list.</p></div>
        {!!weather.sources.length && <div className="guide-status"><h3>Source status for this location</h3><div>{weather.sources.map(source => <p key={source.provider}><strong>{source.name}</strong><span>{source.role}</span><small>{source.note}</small></p>)}</div><small>“Primary” and “Challenger” describe source preference. Check each status note for errors or missing updates; a listed source may not have supplied any value above.</small></div>}
      </section>

      <section id="guide-forecast" className="guide-section">
        <div className="guide-section-title"><span>02 / FORECASTS</span><h2>How a value gets onto the screen</h2><p>Sky Peek reads several feeds. It checks each value before deciding what to show.</p></div>
        <ol className="guide-flow">
          <li><b>1</b><div><h3>Get the data</h3><p>The National Weather Service supplies the main U.S. forecast and nearby station readings. You can connect OpenWeather, Tomorrow.io, or WeatherAPI with a verified key. Open-Meteo fills later days in the 10 Day view. NWS alerts are fetched separately.</p></div></li>
          <li><b>2</b><div><h3>Check what each value means</h3><p>Sky Peek converts units and checks timestamps and plausible ranges. Old or future-dated data is not used. It keeps a one-hour chance of any precipitation separate from a rain-only chance or a three-hour chance.</p></div></li>
          <li><b>3</b><div><h3>Choose a source</h3><p>For each field, Sky Peek considers the eligible sources, a starting source preference, and the age of the data. It takes one source’s value rather than averaging temperatures together. The starting preference has not been proved to be an accuracy ranking.</p></div></li>
          <li><b>4</b><div><h3>Show the result and its limits</h3><p>“Now” uses a recent, suitable station reading when one exists. Otherwise it uses a provider’s current analysis, then an hourly forecast. Missing hours say unavailable. Short gaps can be filled for temperature or wind, but rain chances and gust peaks are not filled that way.</p></div></li>
        </ol>
        <div className="guide-terms">
          <article><CloudRain size={24} aria-hidden="true" /><h3>What does 40% mean?</h3><p>For a standard precipitation forecast, it means a 40% chance of a measurable amount at a point during the stated period. It does not mean rain for 40% of that period. Sky Peek labels rain-only and three-hour chances when those are all it has.</p><External href="https://www.weather.gov/lmk/pops">NWS probability explainer</External></article>
          <article><SearchCheck size={24} aria-hidden="true" /><h3>Observation, analysis, forecast</h3><p>An observation is a reading from a weather station, which may be miles from your saved place. An analysis estimates current conditions from a provider’s data. A forecast predicts a later time; Sky Peek uses one for “now” only when it lacks a suitable current reading or analysis.</p></article>
          <article><SearchCheck size={24} aria-hidden="true" /><h3>Why did it change?</h3><p>New reports and forecast runs can change the values. Look Ahead compares the forecast saved in this browser with a newer one. The Lab checks past predictions against nearby station readings. Neither feature changes source selection automatically.</p><button type="button" onClick={() => nav('days')}>Open Look Ahead <ArrowRight size={15} aria-hidden="true" /></button></article>
        </div>
        <p className="guide-small-note">In the 10 Day view, an NWS day’s precipitation number is the larger of the day and night period chances when both are available. It is not a separate 24-hour probability.</p>
      </section>

      <section id="guide-radar" className="guide-section">
        <div className="guide-section-title"><span>03 / RADAR</span><h2>What the radar map shows</h2><p>Start with the source and time on the map. An observed scan, a model forecast, and a live overlay can appear together, but they describe different moments.</p></div>
        <div className="guide-radar-grid">
          <article><span>OBSERVED IMAGE</span><h3>Reflectivity</h3><p>NOAA radar measures the strength of returned signals in dBZ. Stronger echoes often mean heavier precipitation, but dBZ is not a rainfall total. A blank area may mean missing coverage. RainViewer supplies alternate imagery.</p></article>
          <article><span>STATION PRODUCT</span><h3>Velocity</h3><p>Velocity shows motion toward or away from one radar site. It does not give surface wind speed or the full direction of the wind. Check which station is selected before interpreting it.</p></article>
          <article><span>MODEL FORECAST</span><h3>HRRR simulated radar</h3><p>Frames after the latest observed scan come from NOAA’s HRRR model. The map labels the model run and forecast lead. These frames predict possible echoes; no radar has observed them yet.</p></article>
          <article><span>OTHER LAYERS</span><h3>Different clocks</h3><p>Storm reports can be matched to a nearby radar frame. NWS alerts and lightning overlays show current data even when you select an older frame. SpotCheck arrival times extend reported storm motion into an estimate.</p></article>
        </div>
        <div className="guide-callout"><RadioTower size={22} aria-hidden="true" /><p><strong>Before using the map for a chase:</strong> check the scan’s age, selected radar site, coverage, and official NWS warnings. Sky Peek displays warnings; it does not issue them.</p></div>
        <div className="guide-practice"><h3>Try it on the map</h3><ol><li>Go to the latest observed scan and read its source and time.</li><li>Select a NOAA station. Compare its reflectivity and velocity views.</li><li>Move to an HRRR frame and read its model run and forecast lead.</li></ol></div>
        <button type="button" className="guide-inline-action" onClick={() => nav('radar')}>Explore the radar <ArrowRight size={16} aria-hidden="true" /></button>
      </section>

      <section id="guide-sources" className="guide-section guide-sources">
        <div className="guide-section-title"><span>04 / DATA SOURCES</span><h2>Data sources and further reading</h2><p>These organizations provide the forecasts, observations, maps, and radar products described above. The full credits are in Settings.</p></div>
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
