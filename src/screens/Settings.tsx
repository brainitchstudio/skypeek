import { Star } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ScreenProps } from './shared';
import { getLiveConditions, getPlaceNow, PROVIDERS } from '@/api/weather';
import { Icon, Label, Segmented, ToggleRow } from '@/components/ui';
import { ALERT_TYPES } from '@/lib/alerts';
import { COLORS, iconFor, LEVEL_STYLE, temp, type Units } from '@/lib/format';
import { REFRESH_OPTIONS, useSettings, type SettingsTab } from '@/lib/settings';
import type { Place } from '@/lib/types';
import { PlaceSearch } from '@/components/PlaceSearch';
import { usage } from '@/api/budget';
import { orderPlaces, removeSaved, restoreSaved, savePlace, toggleFavorite } from '@/lib/places';
import type { Weather } from '@/lib/useWeather';
import { BUCKETS, COLLECTING_DAYS, type ReportSource, type Stat } from '@/weather/accuracy';
import type { SafeguardEvent } from '@/weather/safeguards';
import { accuracyExport, accuracyReport, PROVIDER_NAMES, safeguardLog } from '@/weather/service';
import { FORECAST_HOURS } from '@/radar/hrrr';

const CREDITS: [string, string, string][] = [
  ['Forecasts and alerts', 'National Weather Service, NOAA', 'https://www.weather.gov'],
  ['Optional forecast sources', '© OpenWeather, Tomorrow.io, WeatherAPI', 'https://openweathermap.org'],
  ['Extended forecast and place search', 'Weather data by Open-Meteo, CC BY 4.0', 'https://open-meteo.com'],
  ['Sunset, golden hour and civil twilight', 'Sun data by Sunrise-Sunset.org', 'https://sunrise-sunset.org/api'],
  ['Clouds, UV and modeled air quality', 'Open-Meteo / CAMS ENSEMBLE', 'https://open-meteo.com/en/docs/air-quality-api'],
  ['Map data', '© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
  ['Map tiles', 'OpenFreeMap, © OpenMapTiles', 'https://openfreemap.org'],
  ['County lines', 'US Census Bureau', 'https://www.census.gov'],
  ['Satellite imagery', 'Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community', 'https://goto.arcgisonline.com/maps/World_Imagery'],
  ['NOAA radar', 'NOAA / NWS', 'https://opengeo.ncep.noaa.gov/geoserver/www/index.html'],
  ['Simulated radar outlook', 'NOAA HRRR', 'https://rapidrefresh.noaa.gov/hrrr/'],
  ['Radar', '© RainViewer', 'https://www.rainviewer.com'],
  ['Storm tracks', 'NWS NEXRAD via Iowa Environmental Mesonet', 'https://mesonet.agron.iastate.edu'],
  ['Lightning', 'NOAA nowCOAST', 'https://nowcoast.noaa.gov'],
  ['Wind and temperature', 'Weather data by Open-Meteo, CC BY 4.0', 'https://open-meteo.com'],
  ['Radar with your key', '© OpenWeather, © Tomorrow.io', 'https://openweathermap.org'],
];

const TABS: [SettingsTab, string][] = [['general', 'General'], ['alerts', 'Alerts'], ['locations', 'Locations'], ['radar', 'Radar'], ['data', 'Connections']];

export function SettingsScreen({ weather, place, nav, gpsError, onReplayTour, onShowWhatsNew }: ScreenProps & {
  gpsError: string | null;
  onReplayTour: () => void;
  onShowWhatsNew: () => void;
}) {
  const { s, set } = useSettings();
  return (
    <div className="screen settings">
      <div className="set-head">
        <div className="row-between wrap">
          <h1 id="settings-title" tabIndex={-1} className="title small">Settings</h1>

        </div>
        <p className="settings-intro">Preferences are saved in this browser. API keys are kept for this session unless you choose to remember them.</p>
        <select className="settings-section" aria-label="Settings section" value={s.setTab}
          onChange={e => set({ setTab: e.target.value as SettingsTab })}>
          {TABS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <div className="tabs" aria-label="Settings sections">
          {TABS.map(([k, label]) => (
            <button type="button" key={k} aria-current={s.setTab === k ? 'page' : undefined} className={s.setTab === k ? 'on' : ''} onClick={() => set({ setTab: k })}>{label}</button>
          ))}
        </div>
      </div>
      <SettingsPages section={s.setTab + s.mode}>
        {s.setTab === 'alerts' && <><div className="settings-mode"><div><h2>Alert preferences</h2><p className="help">Choose which NWS alerts get a banner or notification. Delivery switches apply to both modes.</p></div><Segmented label="Alert grouping" value={s.mode} onChange={mode => set({ mode })} options={[["types", "By type"], ["tiers", "By severity"]]} /></div><ByType placeName={place.name} /></>}
        {s.setTab === 'general' && <div className="settings-panel"><h2>Forecast preferences</h2><p className="lead">Choose your temperature units and how often forecasts update.</p>        <div className="field">
          <Label>Refresh every</Label>
          <Segmented label="Refresh every" value={s.refreshI} onChange={refreshI => set({ refreshI })} options={REFRESH_OPTIONS.map(([l], i) => [i, l])} className="start" />
        </div>
        <div className="field">
          <Label>Temperature units</Label>
          <Segmented<Units> label="Temperature units" value={s.units} onChange={units => set({ units })} options={[['F', '°F'], ['C', '°C']]} className="start" />
        </div>
        <div className="field">
          <Label>Look Ahead details</Label>
          <p className="help">Choose which extra forecast cards appear in Look Ahead.</p>
          <ToggleRow on={s.showPhotoSky} onClick={() => set({ showPhotoSky: !s.showPhotoSky })}><span className="row-name">Photo &amp; sky</span></ToggleRow>
          <ToggleRow on={s.showOutdoorHealth} onClick={() => set({ showOutdoorHealth: !s.showOutdoorHealth })}><span className="row-name">UV &amp; air quality</span></ToggleRow>
          <ToggleRow on={s.showForecastChanges} onClick={() => set({ showForecastChanges: !s.showForecastChanges })}><span className="row-name">What changed?</span></ToggleRow>
        </div>
        <div className="field">
          <Label>Appearance</Label>
          <ToggleRow on={s.christmasMode} onClick={() => set({ christmasMode: !s.christmasMode })}>
            <span className="row-stack"><span className="row-name">Christmas mode</span><span className="row-note">A decorated tree, presents, garland, and lights from the day after Thanksgiving through December 25.</span></span>
          </ToggleRow>
        </div>
        <div className="field">
          <Label>Help and privacy</Label>
          <button type="button" className="link" onClick={() => nav('guide')}>How SkyPeek works</button>
          <button type="button" className="link" id="replay-tour" onClick={onReplayTour}>Replay welcome tour</button>
          <button type="button" className="link quiet" onClick={onShowWhatsNew}>What’s new</button>
          <a className="link quiet" href="/privacy" target="_blank" rel="noreferrer">Privacy and device data</a>
        </div>
</div>}
        {s.setTab === 'radar' && <RadarSettings />}
        {s.setTab === 'locations' && <Locations gpsError={gpsError} />}
        {s.setTab === 'data' && <DataSource weather={weather} place={place} />}
      </SettingsPages>
    </div>
  );
}

function ByType({ placeName }: { placeName: string }) {
  const { s, set } = useSettings();
  const [notificationNote, setNotificationNote] = useState('');
  const flip = (key: 'types' | 'delivery', i: number) => set(c => ({ [key]: c[key].map((v, j) => (j === i ? !v : v)) }));

  const setNotify = async () => {
    if (s.delivery[1]) { setNotificationNote(''); return flip('delivery', 1); }
    if (!('Notification' in window)) { setNotificationNote('This browser does not support notifications.'); return; }
    try {
      if ((await Notification.requestPermission()) === 'granted') { setNotificationNote(''); flip('delivery', 1); }
      else setNotificationNote('Notifications are blocked. Allow them in your browser settings to turn this on.');
    } catch { setNotificationNote('Could not request notification permission from this browser.'); }
  };

  return (
    <div className="split">
      <div className="side">
        <p className="lead">Choose how SkyPeek handles National Weather Service alerts for {placeName}. Alerts remain visible on the Alerts screen even when delivery is off.</p>
        <div className="group">
          <Label>Delivery</Label>
          {['Today banner', 'Browser notification', 'Sound'].map((name, i) => (
            <ToggleRow key={name} on={s.delivery[i]} onClick={() => (i === 1 ? void setNotify() : flip('delivery', i))}>
              <span className="row-name">{name}</span>
            </ToggleRow>
          ))}
          {notificationNote && <p className="error-note" role="status">{notificationNote}</p>}
          <p className="help">Browser notifications and sound are sent for new alerts while SkyPeek is open. Your browser may block sound until you interact with the page.{s.mode === 'types' ? ' Alert types not listed here remain eligible.' : ' Statements use the advisories and statements setting.'}</p>
        </div>
      </div>
      <div className="wide">
        {s.mode === 'tiers' ? <ByTier /> : ALERT_TYPES.map(([name, level], i) => (
          <ToggleRow key={name} on={s.types[i]} onClick={() => flip('types', i)} className="type-row">
            <i style={{ background: LEVEL_STYLE[level].color }} />
            <span className="n">{name}</span>
            <span className="l">{level}</span>
          </ToggleRow>
        ))}
      </div>
    </div>
  );
}

const TIERS: [string, string, string, string[]][] = [
  ['Warnings', COLORS.red, 'Hazardous weather is happening or imminent.', ['Tornado', 'Severe Thunderstorm', 'Flash Flood', 'Winter Storm']],
  ['Watches', COLORS.orange, 'Conditions are favorable for hazardous weather.', ['Tornado', 'Severe Thunderstorm', 'Flood']],
  ['Advisories & statements', COLORS.yellow, 'Advisories and statements share this delivery setting.', ['Wind', 'Heat', 'Dense Fog', 'Coastal Flood']],
];

function ByTier() {
  const { s, set } = useSettings();
  return (
    <div className="tier-settings">
      <p className="lead narrow">Set how each level of National Weather Service alert reaches you. Examples below each level are not a complete list.</p>
      <div className="tier-grid">
        {TIERS.map(([name, color, desc, list], ti) => (
          <div className="tier" key={name}>
            <div className="stripe" style={{ background: color }} />
            <div><div className="n">{name}</div><div className="d">{desc}</div></div>
            <Segmented label={name} dark className="three" value={s.tiers[ti]} options={[[0, 'Notify'], [1, 'Banner'], [2, 'Off']]}
              onChange={v => set(c => ({ tiers: c.tiers.map((x, j) => (j === ti ? v : x)) }))} />
            <div className="list">{list.map(x => <div key={x}>{x}</div>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Locations({ gpsError }: { gpsError: string | null }) {
  const { s, set } = useSettings();
  const [removed, setRemoved] = useState<{place: Place; index: number; wasViewing: boolean} | null>(null);
  const [added, setAdded] = useState<Place | null>(null);
  const undo = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (removed) undo.current?.focus();
  }, [removed]);
  const view = (p: Place) => set({ gps: false, viewingPlace: p.id, screen: 'today' });
  const [now, setNow] = useState<Record<string, Awaited<ReturnType<typeof getPlaceNow>>>>({});

  useEffect(() => {
    s.places.forEach(p => {
      getPlaceNow(p).then(v => setNow(c => ({ ...c, [p.id]: v }))).catch(() => { /* row shows a dash */ });
    });
  }, [s.places]);

  return (
    <div className="split saved-locations">
      <div className="side">
        <p className="lead">Select a place to see its forecast. Your main location is the fallback when GPS is unavailable. Star favorites to keep them at the top.</p>
        <div className="group">
          <ToggleRow on={s.gps} onClick={() => set(c => ({ gps: !c.gps }))}>
            <span className="row-stack"><span className="row-name">Use current location</span><span className="row-note">Follow this device’s location</span></span>
          </ToggleRow>
          {gpsError && <div className="error-note">{gpsError}</div>}
        </div>
      </div>
      <div className="wide gap">
        <PlaceSearch places={s.places} onChoose={(p, saved) => {
          if (saved) { view(p); return; }
          set(c => ({ places: savePlace(c.places, p) }));
          setAdded(p);
          setRemoved(null);
        }} />
        <div role="status" className="place-feedback">
          {added && <>{added.name} added. <button type="button" onClick={() => view(added)}>View forecast</button></>}
          {removed && <>{removed.place.name} removed. <button type="button" ref={undo} onClick={() => {
            set(c => restoreSaved(c, removed.place, removed.index, removed.wasViewing));
            setRemoved(null);
            requestAnimationFrame(() => document.getElementById('view-' + removed.place.id)?.focus());
          }}>Undo</button></>}
        </div>
        <div>
          {orderPlaces(s.places).map(p => {
            const def = p.id === s.defaultPlace, n = now[p.id];
            const viewing = !s.gps && p.id === (s.viewingPlace ?? s.defaultPlace);
            return (
              <div className="loc" key={p.id}>
                <button type="button" className="star" aria-label={`Favorite ${p.name}`} aria-pressed={!!p.favorite}
                  onClick={() => set(c => ({ places: toggleFavorite(c.places, p) }))}>
                  <Star size={18} fill={p.favorite ? 'currentColor' : 'none'} aria-hidden />
                </button>
                {n ? <Icon kind={iconFor(n.condition, n.isDaytime)} /> : <div />}
                <button type="button" className="nm" id={'view-' + p.id} onClick={() => view(p)} aria-label={'View forecast for ' + p.name}>
                  <span className="a">{p.name}</span><span className="b">{p.region}</span>
                  <span className="place-action">{viewing ? 'Viewing now' : 'View forecast'}</span>
                </button>
                <div className="tmp">{temp(n?.tempF, s.units)}</div>
                <div className="place-actions">
                  {def ? <span className="def on">Main location</span> :
                    <button type="button" className="def" aria-label={'Make ' + p.name + ' main'} onClick={() => set({ defaultPlace: p.id })}>Make main</button>}
                  {!def && <button type="button" className="rm" aria-label={'Remove ' + p.name} onClick={() => {
                    setRemoved({ place: p, index: s.places.indexOf(p), wasViewing: s.viewingPlace === p.id });
                    setAdded(null);
                    set(c => removeSaved(c, p.id));
                  }}>Remove</button>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Usage() {
  const [rows, setRows] = useState(() => usage());
  useEffect(() => {
    const t = setInterval(() => setRows(usage()), 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="credits">
      {rows.map(u => (
        <div key={u.id}>
          <span>{u.name}</span>
          <span>{u.benchedUntil ? `Paused until ${new Date(u.benchedUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : `${u.hourUsed} of ${u.perHour}`}</span>
        </div>
      ))}
    </div>
  );
}

const sourceName = (x: ReportSource) => (x === 'selected' ? 'SkyPeek selection' : x === 'blend' ? 'SkyPeek blend' : x === 'equal' ? 'Equal blend' : PROVIDER_NAMES[x]);

/** Temperature error in the user's units; degrees of difference, so no 32 offset. */
function errorText(s: Stat | undefined, units: Units) {
  if (!s?.n || s.mae == null) return '–';
  return `${(units === 'F' ? s.mae * 1.8 : s.mae).toFixed(1)}°`;
}

function AccuracyPanel({ place }: { place: Place }) {
  const { s } = useSettings();
  const [r, setR] = useState<Awaited<ReturnType<typeof accuracyReport>> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let on = true;
    accuracyReport(place).then(x => { if (on) setR(x); }).catch(() => { if (on) setR(null); });
    return () => { on = false; };
  }, [place]);

  const save = async () => {
    setSaving(true);
    try {
      const url = URL.createObjectURL(new Blob([await accuracyExport(place)], { type: 'application/x-ndjson' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `sky-peek-accuracy-${new Date().toISOString().slice(0, 10)}.jsonl`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setSaving(false);
    }
  };

  if (!r) return <div className="help">Accuracy data isn’t available in this browser.</div>;
  const degrees = (c: number) => `${(s.units === 'F' ? c * 1.8 : c).toFixed(1)}°`;
  const c = r.comparison, cov = r.coverage;
  const verdict = r.noStation ? 'No suitable weather station within 9 miles of this place, so its forecasts can’t be scored.'
    : r.maturity === 'collecting' ? `Still collecting. ${r.independentDays} of ${COLLECTING_DAYS} days scored so far, so it’s too early to compare sources.`
    : !c ? 'Connect a second source to compare them.'
    : `Over ${c.days} days with every source available, the selected forecast was off by ${degrees(c.blendMae)} and the best single source, ${sourceName(c.best.source)}, by ${degrees(c.best.mae)}. The selection won ${c.blendWonDays} of ${c.days} days.${r.maturity === 'provisional' ? ' Early result.' : ''}`;

  return (
    <div className="stack-sm">
      <div className="help">{verdict}</div>
      <div className="help">Audit logging: {r.auditHealth.status}. Storage: {r.auditHealth.persistence}. Status covers this session only; missing records are not proof of clean data. Results are descriptive, not proof of improvement.</div>
      {r.sources.length > 0 && (
        <div className="acc" role="table" aria-label="Average temperature error by how far ahead the forecast was made">
          <div className="acc-row head" role="row"><span role="columnheader">Temperature error</span>{BUCKETS.map(b => <span role="columnheader" key={b.id}>{b.id.replace('-', '–').replace('h', ' hr')}</span>)}</div>
          {r.sources.map(x => (
            <div className="acc-row" role="row" key={x}>
              <span role="cell">{sourceName(x)}</span>
              {BUCKETS.map(b => <span role="cell" key={b.id}>{errorText(r.temperature[x]?.[b.id], s.units)}</span>)}
            </div>
          ))}
        </div>
      )}
      <div className="help">
        Last {r.days} days. Of {cov.expected} hours since logging began, {cov.withForecast} had a saved forecast, {cov.withTruth} had a station reading and {cov.paired} could be scored{cov.pending ? `, with ${cov.pending} still waiting on readings` : ''}. Forecasts are only saved while SkyPeek is open and on screen. This doesn’t change source selection.
      </div>
      <div><button type="button" className="link" disabled={saving} onClick={() => void save()}>Export data</button></div>
    </div>
  );
}

function SafeguardPanel({ place }: { place: Place }) {
  const [log, setLog] = useState<SafeguardEvent[] | null>(null);

  useEffect(() => {
    let on = true;
    safeguardLog(place).then(x => { if (on) setLog(x); }).catch(() => { if (on) setLog(null); });
    return () => { on = false; };
  }, [place]);

  if (!log) return <div className="help">The safeguard log isn’t available in this browser.</div>;
  if (!log.length) return <div className="help">Nothing has been caught for this place in the last 30 days.</div>;
  return (
    <div className="stack-sm">
      <div className="guards">
        {log.slice(0, 20).map(e => (
          <div className="guard" key={e.id}>
            <div className="when">{new Date(e.lastAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}{e.count > 1 ? ` · ${e.count} times` : ''}</div>
            <div>{e.why}</div>
            <div className="did">{e.action}</div>
          </div>
        ))}
      </div>
      {log.length > 20 && <div className="help">Showing the latest 20 of {log.length}. Export data includes them all.</div>}
    </div>
  );
}

function DataSource({ weather, place }: { weather: Weather; place: Place }) {
  const { s, set } = useSettings();
  const [show, setShow] = useState(false);
  const [testingProvider, setTestingProvider] = useState<number | null>(null);
  const [bad, setBad] = useState('');
  const testId = useRef(0);
  const P = PROVIDERS[s.provider] ? s.provider : 0, prov = PROVIDERS[P];
  const key = s.keys[P] ?? '';
  const verified = !!s.verified[P];
  const role = weather.sources.find(x => x.name === prov.name);
  const testing = testingProvider === P;

  const test = async () => {
    const testedKey = key.trim();
    if (!testedKey) { setBad('Enter a key first.'); return; }
    const attempt = ++testId.current;
    setTestingProvider(P); setBad('');
    try {
      await getLiveConditions(P, testedKey, place);
      if (attempt === testId.current) set(c => c.keys[P]?.trim() === testedKey ? { verified: { ...c.verified, [P]: true } } : {});
    } catch (e) {
      if (attempt === testId.current) {
        set(c => ({ verified: { ...c.verified, [P]: false } }));
        setBad((e as Error).message);
      }
    } finally {
      if (attempt === testId.current) setTestingProvider(null);
    }
  };

  const [dot, fg, status] = testing ? ['#bdbdb8', '#555', 'Testing…']
    : bad ? [COLORS.red, '#b3261e', bad]
    : !prov.needsKey ? role?.role === 'Not available here' ? [COLORS.red, '#b3261e', 'NWS forecasts are available for U.S. locations only'] : [COLORS.green, '#333', 'No key required']
    : verified ? [role && !role.healthy ? COLORS.red : COLORS.green, role && !role.healthy ? '#b3261e' : '#333', role ? `${role.healthy ? 'Connected' : 'Problem'} · ${role.note}` : 'Connected']
    : ['#cfcfca', '#888', 'Not tested'];


  return (
    <div className="split">
      <div className="side">
        <p className="lead">For U.S. locations, NWS supplies the main forecast and alerts. Open-Meteo extends the outlook past NWS coverage. Connected providers can supply individual forecast values when eligible; selecting one below only opens its connection settings.</p>
        <div className="group ruled">
          <Label>Last updated</Label>
          <div className="row-name">{weather.updatedAt ? weather.updatedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '–'}</div>
        </div>
      </div>
      <div className="wide gap-lg">
        <div className="field">
          <Label>Manage a source</Label>
          <div className="providers">
            {PROVIDERS.map((p, i) => (
              <button type="button" key={p.name} className={i === P ? 'on' : ''} onClick={() => { testId.current++; setTestingProvider(null); setBad(''); setShow(false); set({ provider: i }); }}>
                <span className="row-stack"><span className="pn">{p.name}</span><span className="row-note">{p.note}</span></span>
                <i />
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <Label>API key</Label>
          {prov.needsKey ? <>
            <div className="key-row">
              <div className="key-box">
                <input type={show ? 'text' : 'password'} value={key} placeholder={`Paste your ${prov.name} key`} aria-label={`${prov.name} API key`} autoComplete="off"
                  onChange={e => { testId.current++; setTestingProvider(null); setBad(''); const v = e.target.value; set(c => ({ keys: { ...c.keys, [P]: v }, verified: { ...c.verified, [P]: false } })); }} />
                <button type="button" onClick={() => setShow(x => !x)}>{show ? 'Hide' : 'Show'}</button>
              </div>
              <button type="button" className="primary" disabled={testing} onClick={() => void test()}>{testing ? 'Testing…' : 'Test connection'}</button>
            </div>
            <div className="help">{prov.help}</div>
            <ToggleRow on={!!s.rememberKeys[P]} onClick={() => set(c => ({ rememberKeys: { ...c.rememberKeys, [P]: !c.rememberKeys[P] } }))}>Remember this key on this device</ToggleRow>
            <p className="help">By default, keys last for this browser session. Remembered keys remain readable by this site's code and anyone using this browser profile. Existing keys now use session storage unless you choose to remember them.</p>
            <button type="button" className="link" onClick={() => {
              testId.current++; setTestingProvider(null);
              set(c => ({ keys: Object.fromEntries(Object.entries(c.keys).filter(([id]) => Number(id) !== P)), verified: { ...c.verified, [P]: false } }));
              setBad(''); setShow(false);
            }}>Disconnect and remove key</button>
          </> : <div className="no-key">No key needed for the National Weather Service.</div>}
          <div className="status"><i style={{ background: dot }} /><span style={{ color: fg }}>{status}</span></div>
        </div>
        {weather.sources.length > 0 && (
          <div className="field">
            <Label>Forecast sources</Label>
            <div className="credits">
              {weather.sources.map(x => (
                <div key={x.provider}><span>{x.name} · {x.role}</span><span style={{ color: x.healthy ? undefined : '#b3261e' }}>{x.note}</span></div>
              ))}
            </div>
          </div>
        )}
        <div className="field">
          <Label>Forecast accuracy</Label>
          <a href="/lab">Open experiment dashboard →</a>
          <AccuracyPanel place={place} />
        </div>
        <div className="field">
          <Label>Safeguards</Label>
          <SafeguardPanel place={place} />
        </div>
        <div className="field">
          <Label>Requests this hour</Label>
          <Usage />
        </div>
        <div>
          <Label>Data sources and credits</Label>
          <div className="credits">
            {CREDITS.map(([use, who, href]) => (
              <div key={use}><span>{use}</span><a href={href} target="_blank" rel="noreferrer">{who}</a></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function RadarSettings() {
  const { s, set } = useSettings();
  const owOk = !!(s.verified[1] && s.keys[1]), tmOk = !!(s.verified[2] && s.keys[2]);
  const radarBad = (s.radarSrc === 2 && !owOk) || (s.radarSrc === 3 && !tmOk);
  const radarNote = radarBad ? 'This source needs a tested key in Connections. The map shows demo imagery until one is available.'
    : s.radarSrc === 0 ? 'Demo imagery is simulated weather for exploring the map.'
    : s.radarSrc === 5 ? 'Uses the NOAA station selected on the radar map, or the nearest station if none was selected. Products include reflectivity and velocity.'
    : 'Observed precipitation imagery. Availability and detail depend on the source.';
  return <div className="settings-panel"><h2>Radar & maps</h2><p className="lead">Choose a map background and the imagery shown when radar opens. Layers and station products can be changed on the map.</p>        <div className="field">
          <Label>Radar base map</Label>
          <Segmented label="Radar base map" value={s.basemap === 2 ? 2 : 0} onChange={basemap => set({ basemap })} options={[[0, 'Flat'], [2, 'Satellite']]} className="start" />
          <div className="help">Map data from OpenStreetMap through OpenFreeMap. Satellite imagery from Esri. No key needed.</div>
        </div>
        <div className="field">
          <Label>Radar imagery</Label>
          <Segmented label="Radar imagery" value={s.radarSrc} onChange={radarSrc => set({ radarSrc })} options={[[4, 'NOAA national'], [5, 'NOAA station'], [1, 'RainViewer'], [2, 'OpenWeather'], [3, 'Tomorrow.io'], [0, 'Demo']]} className="start" />
          <div className="help" style={{ color: radarBad ? '#b3261e' : undefined }}>{radarNote}</div>
        </div>
        <div className="field">
          <Label>Simulated radar outlook</Label>
          <Segmented label="Simulated radar outlook" value={FORECAST_HOURS.includes(s.radarForecastHours as typeof FORECAST_HOURS[number]) ? s.radarForecastHours : 6} onChange={radarForecastHours => set({ radarForecastHours })} options={FORECAST_HOURS.map(hours => [hours, `${hours} hr`])} className="start" />
          <div className="help">Sets how far the optional HRRR model frames extend beyond observed radar. The range also appears in radar playback.</div>
        </div>
        <div className="field">
          <Label>Individual lightning reports</Label>
          <div className="help">The connected OpenWeather key is used first when its plan includes the Lightning API. Reports cover 50 km around your active location.</div>
          <input type="password" aria-label="Weather Company lightning API key" autoComplete="off" value={s.keys[4] ?? ''}
            placeholder="Weather Company lightning API key" onChange={e => set(current => ({ keys: { ...current.keys, 4: e.target.value } }))} />
          <ToggleRow on={!!s.rememberKeys[4]} onClick={() => set(c => ({ rememberKeys: { ...c.rememberKeys, 4: !c.rememberKeys[4] } }))}>Remember lightning key on this device</ToggleRow>
          <div className="help">Optional fallback: a Weather Company key with Recent Lightning Strikes for Region access covers 100 miles. NOAA density and the nearby lightning banner work without a key.</div>
        </div>
</div>;
}

/** Each section scrolls as one page so long credits and expanded content remain reachable. */
function SettingsPages({ children, section }: { children: ReactNode; section: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => { if (viewport.current) viewport.current.scrollTop = 0; }, [section]);
  return <div className="settings-pages" ref={viewport}>{children}</div>;
}
