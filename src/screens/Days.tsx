import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Pending, StaleNote, type ScreenProps } from './shared';
import { LookAheadDetails } from './LookAheadDetails';
import { Icon } from '@/components/ui';
import { TodayBackground } from '@/components/TodayBackground';
import { dailyOutlook } from '@/lib/forecast';
import { clock, COLORS, temp, dateKey } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { weekendPlan } from '@/lib/weekendPlanner';
import type { useForecastChanges } from '@/lib/forecastChanges';
import { weatherForPlace } from '@/lib/todayScene';
import type { Day } from '@/lib/types';

export type LookView = { tab: 'weekend' | 'ten-day'; date?: string; nextWeekend?: boolean };

function condition(d: Day) {
  return d.condition || ({ sun: 'Clear', moon: 'Clear', partly: 'Partly cloudy', 'partly-night': 'Partly cloudy',
    cloud: 'Cloudy', rain: 'Rain', storm: 'Storms', snow: 'Snow', none: 'Unavailable' })[d.icon];
}

function Narrative({ day }: { day: Day }) {
  const { s } = useSettings();
  if (day.source === 'Open-Meteo') {
    return <>{condition(day)} · High {temp(day.hiF, s.units)}, low {temp(day.loF, s.units)}.</>;
  }
  return <>
    {day.source === 'National Weather Service' && s.units === 'C' && <small className="day-note">Original NWS forecast in °F</small>}
    {day.nightSummary && <strong>Day · </strong>}{day.summary}
    {day.nightSummary && <div><strong>Night · </strong>{day.nightSummary}</div>}
    {(day.nightSummary || day.hiEstimated) && <small className="day-note">
      {day.nightSummary && 'Precipitation and wind show the higher of the day and night values. '}
      {day.hiEstimated && '~ High estimated from hourly forecasts.'}
    </small>}
  </>;
}

export function DaysScreen({ look, setLook, weather, nav, place, forecastChange }: Pick<ScreenProps, 'weather' | 'nav' | 'place'> & { look: LookView; setLook: (view: LookView) => void; forecastChange: ReturnType<typeof useForecastChanges> }) {
  const { s } = useSettings();
  const { tab } = look;
  const setTab = (tab: LookView['tab']) => setLook({ ...look, tab });
  const [clockNow, setClockNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setClockNow(new Date());
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const f = weather.forecast;
  const days = f?.days ?? [];
  const sunday = f && new Date(dateKey(clockNow, f.timeZone) + 'T12:00:00Z').getUTCDay() === 0;
  const weekend = useMemo(() => f ? weekendPlan(f.days, f.hours, f.timeZone, clockNow, weather.alerts, !look.nextWeekend) : null, [f, weather.alerts, clockNow, look.nextWeekend]);
  const activeAlerts = weather.alerts.filter(a => !a.cancelled && (a.endsAt == null || a.endsAt > clockNow.getTime()));
  const expandedDay = days.findIndex(d => d.date === look.date);
  const sel = Math.max(0, expandedDay);
  const selectedRow = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (tab !== 'ten-day' || expandedDay < 0) return;
    const reveal = () => selectedRow.current?.scrollIntoView({ block: 'nearest' });
    reveal();
    const media = window.matchMedia('(max-width: 700px)');
    media.addEventListener('change', reveal);
    return () => media.removeEventListener('change', reveal);
  }, [tab, expandedDay]);
  const range = useMemo(() => {
    const v = days.flatMap(d => [d.hiF, d.loF]).filter((x): x is number => x != null);
    return v.length ? { mn: Math.min(...v), mx: Math.max(...v) } : { mn: 0, mx: 1 };
  }, [days]);
  const switchTab = (next: 'weekend' | 'ten-day') => {
    setTab(next);
    document.getElementById(`${next}-tab`)?.focus();
  };
  const onTabKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      switchTab(tab === 'weekend' ? 'ten-day' : 'weekend');
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      switchTab(e.key === 'Home' ? 'weekend' : 'ten-day');
    }
  };
  if (!f || !days.length) return <Pending weather={weather} />;

  const span = range.mx - range.mn || 1;
  const row = (d: Day) => {
    const lo = d.loF ?? d.hiF ?? range.mn, hi = d.hiF ?? lo;
    return { left: `${((lo - range.mn) / span) * 100}%`, width: `${((hi - lo) / span) * 100}%`, background: hi >= 62 ? COLORS.yellow : COLORS.blue };
  };
  const spanText = (min: number, max: number, format: (n: number) => string) => min === max ? format(min) : `${format(min)}–${format(max)}`;
  const weekendDay = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const windowTime = (iso: string) => clock(new Date(iso), f.timeZone);
  const coverageThrough = weekend?.coverage.through ? `${new Date(weekend.coverage.through).toLocaleDateString('en-US', { weekday: 'short', timeZone: f.timeZone })} ${windowTime(weekend.coverage.through)}` : null;
  const sceneDay = (tab === 'weekend' ? weekend?.days.find(d => d.date === weekend.bestDay) ?? weekend?.days[0] : days[sel]) ?? days[0];
  const scene = { time: 'afternoon' as const, weather: weatherForPlace(sceneDay.summary, sceneDay.windMph, sceneDay.hiF, true) };

  return (
    <div className={`screen days look-ahead${tab === 'weekend' ? ' look-ahead-weekend' : ''}`}>
      <div className="look-ahead-scene"><TodayBackground scene={scene} /></div>
      <div className="days-head">
        <h1 className="title">Look Ahead</h1>
        <div className="sub">{tab === 'ten-day' ? dailyOutlook(days, x => temp(x, s.units)) : place.name}</div>
      </div>
      <StaleNote weather={weather} />
      <div className="look-ahead-tabs" role="tablist" aria-label="Look Ahead views">
        <button type="button" role="tab" id="weekend-tab" aria-controls="weekend-panel" aria-selected={tab === 'weekend'} tabIndex={tab === 'weekend' ? 0 : -1} onKeyDown={onTabKey} onClick={() => setTab('weekend')}>Weekend planner</button>
        <button type="button" role="tab" id="ten-day-tab" aria-controls="ten-day-panel" aria-selected={tab === 'ten-day'} tabIndex={tab === 'ten-day' ? 0 : -1} onKeyDown={onTabKey} onClick={() => setTab('ten-day')}>10 Day</button>
      </div>
      {tab === 'weekend' && sunday && <button type="button" className="link" onClick={() => setLook({ ...look, nextWeekend: !look.nextWeekend })}>
        {look.nextWeekend ? 'Show rest of today' : 'Show next weekend'}
      </button>}
      {tab === 'weekend' && <div id="weekend-panel" role="tabpanel" aria-labelledby="weekend-tab">{weekend ? <section className="weekend-plan" aria-label="Weekend planner">
        <div className="weekend-intro"><h2>{weekend.bestDay ? weekendDay(weekend.bestDay) + ' looks better overall' :
          weekend.days.length === 1 ? (sunday && !look.nextWeekend ? 'Rest of today' : 'Partial weekend forecast') :
          weekend.comparable ? 'Both days look similar' : 'Weekend forecast'}</h2></div>
        {weekend.bestDay && <p className="weekend-reason">{(() => {
          const best = weekend.days.find(d => d.date === weekend.bestDay)!;
          const other = weekend.days.find(d => d.date !== weekend.bestDay)!;
          if (best.pop! < other.pop!) return 'Lower precipitation chance than ' + weekendDay(other.date) + '.';
          if (best.windMph! < other.windMph!) return 'Lighter wind than ' + weekendDay(other.date) + '.';
          return 'More moderate temperatures than ' + weekendDay(other.date) + '.';
        })()}</p>}
        <div className="weekend-days">{weekend.days.map(d =>
          <button key={d.date} type="button" className={weekend.bestDay === d.date ? 'weekend-day-best' : ''}
            onClick={() => setLook({ ...look, tab: 'ten-day', date: d.date })}>
            <span className="weekend-day-top">{weekendDay(d.date)} · {d.dateLabel.split(', ').at(-1)} <span aria-hidden>→</span></span>
            <span className="weekend-day-main"><Icon kind={d.icon} /><strong>{temp(d.hiF, s.units)}</strong> / {temp(d.loF, s.units)} · {condition(d)}</span>
            <span className="weekend-metrics">{d.pop == null ? 'Precip. unavailable' : d.pop + '% precip.'} · {d.windMph == null ? 'Wind unavailable' : d.windMph + ' mph wind'}</span>
            {weekend.hasHourly && !weekend.usableDates.includes(d.date) && <small>Incomplete hourly coverage</small>}
          </button>)}</div>
          {activeAlerts.length > 0 ? <div className="weekend-alerts"><strong>{weather.alertFeed.status === 'fresh' ? 'Current NWS alerts' : 'Last known NWS alerts'}</strong>{activeAlerts.map(a => <button type="button" key={a.id} onClick={() => nav('alertDetail', { alertId: a.id })}>{a.title}{a.until ? ` · ${a.until}` : ''}</button>)}<small>Review official alerts before outdoor plans.</small></div> : weather.alertFeed.status !== 'fresh' && <p>Alert status is {weather.alertFeed.status === 'unsupported' ? 'unavailable for this location' : 'unavailable or out of date'}. Check official warnings before outdoor plans.</p>}
        <div className="weekend-section-heading"><strong>Outdoor timing</strong></div>
        {!!weekend.windows.length && <div className="weekend-windows" aria-label="Suggested outdoor windows">{weekend.windows.map((window, i) => <div className={`weekend-window-card${i === 0 ? ' primary' : ''}`} key={window.start}>
          <span>{i === 0 ? 'BEST FORECAST WINDOW' : 'BACKUP WINDOW'}</span>
          <strong>{weekendDay(window.date)} <b>·</b> {windowTime(window.start)}–{windowTime(window.end)}</strong>
          <div className="weekend-window-stats"><div><small>PRECIP. / HOUR</small><b>{spanText(window.rainPct.min, window.rainPct.max, n => `${n}%`)}</b></div><div><small>WIND</small><b>{spanText(window.windMph.min, window.windMph.max, n => `${n} mph`)}</b></div><div><small>TEMPERATURE</small><b>{spanText(window.tempF.min, window.tempF.max, n => temp(n, s.units))}</b></div></div>
          <p className="window-conditions">{Array.from(new Set(f.hours.filter(h => Date.parse(h.start) >= Date.parse(window.start) && Date.parse(h.start) < Date.parse(window.end)).map(h => h.condition))).join(' → ')}</p>
          <details className="window-details"><summary>Hourly breakdown</summary>
            {f.hours.filter(h => Date.parse(h.start) >= Date.parse(window.start) && Date.parse(h.start) < Date.parse(window.end))
              .map(h => <p key={h.start}>{windowTime(h.start)} · {h.condition} · {temp(h.tempF, s.units)} · {h.pop}% precip. · {h.windMph} mph</p>)}
          </details>
        </div>)}</div>}
        {weekend.windows.length === 1 && <p className="weekend-window">No separate backup window meets the same checks in the available hourly forecast.</p>}
        {!weekend.windows.length && <p className="weekend-window">{!weekend.hasHourly ? 'No three consecutive hours available yet.' : !weekend.usableDates.length ? 'Missing hourly wind, temperature or precipitation data.' : 'No suitable three-hour stretch in the available forecast.'}</p>}
        <div className="weekend-context">
          <p>Lower precipitation chances, lighter wind and moderate temperatures score higher. Timing uses consecutive hours between 8 AM and 8 PM.</p>
          <p>{coverageThrough ? `Hourly detail available through ${coverageThrough}.` : 'Hourly timing is not available for this weekend; the day cards use the daily forecast.'}{weekend.coverage.missingRainHours > 0 ? ` ${weekend.coverage.missingRainHours} weekend hour${weekend.coverage.missingRainHours === 1 ? ' has' : 's have'} an unavailable or differently defined precipitation chance.` : ''}</p>
          <p>{weather.updatedAt ? `Latest forecast data fetched ${weather.updatedAt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: f.timeZone })} at ${clock(weather.updatedAt, f.timeZone)}.` : 'Forecast update time unavailable.'}{weather.staleSince ? ' This forecast may be out of date.' : ''}</p>

        </div>
      </section> : <div className="weekend-empty">The next weekend is outside the available forecast. <button className="link" onClick={() => switchTab('ten-day')}>View 10 Day</button></div>}<LookAheadDetails place={place} forecast={f} change={forecastChange} /></div>}
      {tab === 'ten-day' && <div id="ten-day-panel" role="tabpanel" aria-labelledby="ten-day-tab" className="days-body">
        <div className="day-list">
          {days.map((d, i) => (
            <div key={d.date} className={`day-card${i === expandedDay ? ' open' : ''}`}>
            <button type="button" className={`day-row${i === sel ? ' sel' : ''}`}
              aria-expanded={i === expandedDay} aria-controls={`day-detail-${d.date}`}
              ref={i === expandedDay ? selectedRow : undefined}
              onClick={() => setLook({ ...look, date: window.matchMedia('(max-width: 700px)').matches && expandedDay === i ? undefined : d.date })}>
              <div className="d">{i === 0 ? d.short : d.dateLabel}<small>{condition(d)}</small></div>
              <Icon kind={d.icon} />
              <div className="pop"><small>Precip.</small>{d.pop == null ? '–' : `${d.pop}%`}</div>
              <div className="lo"><small>Low</small>{temp(d.loF, s.units)}</div>
              <div className="range"><div style={row(d)} /></div>
              <div className="hi"><small>High</small>{d.hiEstimated ? '~' : ''}{temp(d.hiF, s.units)}</div>
              <ChevronDown className="day-chevron" size={18} aria-hidden="true" />
            </button>
            <div id={`day-detail-${d.date}`} className="day-card-detail" aria-hidden={i !== expandedDay}>
              <div className="day-card-detail-inner">
                <div className="day-card-detail-content">
                  <div className="day-card-date">{d.dateLabel}</div>
                  <div className="day-card-name">{d.name}</div>
                  <div className="day-card-summary"><Narrative day={d} /></div>
                  <div className="day-card-stats">
                    <div><span>Precip.</span><strong>{d.pop == null ? '–' : `${d.pop}%`}</strong></div>
                    <div><span>Wind</span><strong>{d.windMph == null ? '–' : `${d.windMph} mph`}</strong></div>
                  </div>
                  {d.source && <div className="provenance">{d.highFrom ? `Text from ${d.source}. High from ${d.highFrom}.` : `From ${d.source}.`}</div>}
                </div>
              </div>
            </div>
            </div>
          ))}
        </div>
        <div className="day-panel">
          {days.slice(sel, sel + 1).map(d =>
              <div key={d.date} className="pane" tabIndex={0}>
                <div className="date">{d.dateLabel}</div>
                <div className="name">{d.name}</div>
                <div className="big-icon"><Icon kind={d.icon} /></div>
                <div className="temps"><div className="h">{d.hiEstimated ? '~' : ''}{temp(d.hiF, s.units)}</div><div className="l">{temp(d.loF, s.units)}</div></div>
                <div className="summary"><Narrative day={d} /></div>
                {d.source && <div className="provenance">{d.highFrom ? `Text from ${d.source}. High from ${d.highFrom}.` : `From ${d.source}.`}</div>}
                <div className="stats">
                  <div><div className="cap">Precip.</div><div className="val pop">{d.pop == null ? '–' : `${d.pop}%`}</div></div>
                  <div><div className="cap">Wind</div><div className="val">{d.windMph == null ? '–' : `${d.windMph} mph`}</div></div>
                </div>
              </div>
          )}
        </div>
      </div>}
    </div>
  );
}
