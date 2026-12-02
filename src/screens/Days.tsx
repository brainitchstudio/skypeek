import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Pending, StaleNote, type ScreenProps } from './shared';
import { ForecastInsights } from './ForecastInsights';
import { Icon } from '@/components/ui';
import { TodayBackground } from '@/components/TodayBackground';
import { isChristmasSeason } from '@/lib/christmasMode';
import { dailyOutlook } from '@/lib/forecast';
import { clock, COLORS, temp } from '@/lib/format';
import { useOutdoorDetails } from '@/lib/outdoorDetails';
import { useSettings } from '@/lib/settings';
import { useTelemetry } from '@/lib/telemetry';
import { weekendPlan } from '@/lib/weekendPlanner';
import type { useForecastChanges } from '@/lib/forecastChanges';
import { weatherForPlace } from '@/lib/todayScene';
import type { Day } from '@/lib/types';

const TRANSITION = 'opacity .4s ease, transform .4s cubic-bezier(.2,.7,.2,1)';

/** Two stacked panes: the new day slides in as the old one slides out. */
function useDayPanes(start: number) {
  const [p, setP] = useState({ slots: [start, start], active: 0, x: [0, 0], noTr: -1 });
  const cur = useRef(start);
  const pick = (i: number) => {
    if (i === cur.current) return;
    const dir = i > cur.current ? 1 : -1;
    cur.current = i;
    setP(s => {
      const n = 1 - s.active, slots = [...s.slots], x = [0, 0];
      slots[n] = i;
      x[n] = dir * 40;
      return { ...s, slots, x, noTr: n };
    });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setP(s => {
        const n = 1 - s.active, x = [0, 0];
        x[s.active] = -dir * 40;
        return { ...s, active: n, x, noTr: -1 };
      });
    }));
  };
  return { p, pick };
}

export function DaysScreen({ weather, nav, place, forecastChange }: Pick<ScreenProps, 'weather' | 'nav' | 'place'> & { forecastChange: ReturnType<typeof useForecastChanges> }) {
  const { s, set } = useSettings();
  const { enabled: telemetryEnabled, track } = useTelemetry();
  const [tab, setTab] = useState<'weekend' | 'ten-day'>('weekend');
  const [clockNow, setClockNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const f = weather.forecast;
  const availableLogged = useRef(false);
  useEffect(() => {
    if (!telemetryEnabled) { availableLogged.current = false; return; }
    if (!f || availableLogged.current) return;
    availableLogged.current = true;
    track({ name: 'feature_available', detail: 'ten_day' });
    if (f.days.length) track({ name: 'feature_available', detail: 'weekend_planner' });
  }, [f, telemetryEnabled, track]);
  const days = f?.days ?? [];
  const weekend = useMemo(() => f ? weekendPlan(f.days, f.hours, f.timeZone, new Date(), weather.alerts) : null, [f, weather.alerts]);
  const activeAlerts = weather.alerts.filter(a => !a.cancelled && (a.endsAt == null || a.endsAt > Date.now()));
  const sel = Math.min(s.day, Math.max(0, days.length - 1));
  const [expandedDay, setExpandedDay] = useState<number | null>(sel);
  const selectedDate = days[expandedDay ?? sel]?.date ?? '';
  const outdoor = useOutdoorDetails(place, selectedDate, tab === 'ten-day' && s.showPhotoSky, tab === 'ten-day' && s.showOutdoorHealth);
  const { p, pick } = useDayPanes(sel);
  const range = useMemo(() => {
    const v = days.flatMap(d => [d.hiF, d.loF]).filter((x): x is number => x != null);
    return v.length ? { mn: Math.min(...v), mx: Math.max(...v) } : { mn: 0, mx: 1 };
  }, [days]);
  const switchTab = (next: 'weekend' | 'ten-day') => {
    if (next !== tab) track({ name: 'feature_used', detail: next === 'weekend' ? 'weekend_planner' : 'ten_day' });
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
  const sceneDay = (tab === 'weekend' ? weekend?.days.find(d => d.date === weekend.bestDay) ?? weekend?.days[0] : null) ?? days[0];
  const scene = { time: 'afternoon' as const, weather: weatherForPlace(sceneDay.summary, sceneDay.windMph, sceneDay.hiF, true) };
  const christmasAmbient = s.christmasMode && isChristmasSeason(clockNow);

  return (
    <div className={`screen days look-ahead${tab === 'weekend' ? ' look-ahead-weekend' : ''}`}>
      {!christmasAmbient && <div className="look-ahead-scene"><TodayBackground scene={scene} /></div>}
      <div className="days-head">
        <h1 className="title">Look Ahead</h1>
        <div className="sub">{tab === 'ten-day' ? dailyOutlook(days, x => temp(x, s.units)) : 'Make a plan for the next weekend.'}</div>
      </div>
      <StaleNote weather={weather} />
      <div className="look-ahead-tabs" role="tablist" aria-label="Look Ahead views">
        <button type="button" role="tab" id="weekend-tab" aria-controls="weekend-panel" aria-selected={tab === 'weekend'} tabIndex={tab === 'weekend' ? 0 : -1} onKeyDown={onTabKey} onClick={() => switchTab('weekend')}>Weekend planner</button>
        <button type="button" role="tab" id="ten-day-tab" aria-controls="ten-day-panel" aria-selected={tab === 'ten-day'} tabIndex={tab === 'ten-day' ? 0 : -1} onKeyDown={onTabKey} onClick={() => switchTab('ten-day')}>10 Day</button>
      </div>
      {tab === 'weekend' && <div id="weekend-panel" role="tabpanel" aria-labelledby="weekend-tab">{weekend ? <section className="weekend-plan" aria-label="Weekend planner">
        <div className="weekend-intro"><span>THE WEEKEND, AT A GLANCE</span><h2>{weekend.bestDay ? `${weekendDay(weekend.bestDay)} looks better.` : 'Find your moment outside.'}</h2><p>Compare the days, then pick a time that fits the forecast.</p></div>
        <div className="weekend-section-heading"><span>01 / THE DAYS</span><strong>Weekend forecast</strong></div>
        <div className="weekend-days">{weekend.days.map(d => <article key={d.date} className={weekend.bestDay === d.date ? 'weekend-day-best' : ''}>
          <div className="weekend-day-top"><span>{new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })}</span>{weekend.bestDay === d.date && <em>Better pick</em>}</div>
          <div className="weekend-day-main"><Icon kind={d.icon} /><strong>{temp(d.hiF, s.units)}</strong><span>high</span></div>
          <p>{d.pop == null ? 'Rain chance unavailable' : `${d.pop}% precipitation chance`}<br />{d.windMph == null ? 'Wind unavailable' : `${d.windMph} mph wind`}</p>
          <small>{d.source ? `Forecast: ${d.source}` : 'Forecast source unavailable'}</small>
        </article>)}</div>
        <div className="weekend-section-heading"><span>02 / THE TIMING</span><strong>Outdoor timing</strong></div>
        {!!weekend.windows.length && <div className="weekend-windows" aria-label="Suggested outdoor windows">{weekend.windows.map((window, i) => <div className={`weekend-window-card${i === 0 ? ' primary' : ''}`} key={window.start}>
          <span>{i === 0 ? 'BEST FORECAST WINDOW' : 'BACKUP WINDOW'}</span>
          <strong>{weekendDay(window.date)} <b>·</b> {windowTime(window.start)}–{windowTime(window.end)}</strong>
          <div className="weekend-window-stats"><div><small>RAIN CHANCE / HOUR</small><b>{spanText(window.rainPct.min, window.rainPct.max, n => `${n}%`)}</b></div><div><small>WIND</small><b>{spanText(window.windMph.min, window.windMph.max, n => `${n} mph`)}</b></div><div><small>TEMPERATURE</small><b>{spanText(window.tempF.min, window.tempF.max, n => temp(n, s.units))}</b></div></div>
        </div>)}</div>}
        {weekend.windows.length === 1 && <p className="weekend-window">No separate backup window meets the same checks in the available hourly forecast.</p>}
        {!weekend.windows.length && <p className="weekend-window">{weekend.hasHourly ? 'No three-hour window clears the rain, wind, temperature, thunderstorm, and current alert checks.' : 'No three-hour hourly stretch is available for this weekend yet.'}</p>}
        <div className="weekend-context">
          <p>Based on forecast rain, wind, and temperature. A chance of precipitation does not guarantee a dry hour.</p>
          <p>{coverageThrough ? `Hourly detail available through ${coverageThrough}.` : 'Hourly timing is not available for this weekend; the day cards use the daily forecast.'}{weekend.coverage.missingRainHours > 0 ? ` ${weekend.coverage.missingRainHours} weekend hour${weekend.coverage.missingRainHours === 1 ? ' has' : 's have'} an unavailable or differently defined rain chance.` : ''}</p>
          <p>{weather.updatedAt ? `Latest forecast data fetched ${weather.updatedAt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: f.timeZone })} at ${clock(weather.updatedAt, f.timeZone)}.` : 'Forecast update time unavailable.'}{weather.staleSince ? ' This forecast may be out of date.' : ''}</p>
          {activeAlerts.length > 0 ? <div className="weekend-alerts"><strong>{weather.alertFeed.status === 'fresh' ? 'Current NWS alerts' : 'Last known NWS alerts'}</strong>{activeAlerts.map(a => <button type="button" key={a.id} onClick={() => nav('alertDetail', { alertId: a.id })}>{a.title}{a.until ? ` · ${a.until}` : ''}</button>)}<small>Review official alerts before outdoor plans.</small></div> : weather.alertFeed.status !== 'fresh' && <p>Alert status is {weather.alertFeed.status === 'unsupported' ? 'unavailable for this location' : 'unavailable or out of date'}. Check official warnings before outdoor plans.</p>}
        </div>
      </section> : <div className="weekend-empty">The next weekend is outside the available forecast. Check the 10 Day view for the latest outlook.</div>}</div>}
      {tab === 'ten-day' && <div id="ten-day-panel" role="tabpanel" aria-labelledby="ten-day-tab" className="days-body">
        <div className="day-list">
          {days.map((d, i) => (
            <div key={d.date} className={`day-card${i === expandedDay ? ' open' : ''}`}>
            <button type="button" className={`day-row${i === sel ? ' sel' : ''}`}
              aria-expanded={i === expandedDay} aria-controls={`day-detail-${d.date}`}
              onClick={() => {
                const next = window.matchMedia('(max-width: 700px)').matches && expandedDay === i ? null : i;
                setExpandedDay(next);
                if (next !== null) track({ name: 'feature_used', detail: 'day_expanded' });
                if (next !== null) { pick(i); set({ day: i }); }
              }}>
              <div className="d">{d.short}</div>
              <Icon kind={d.icon} />
              <div className="pop">{d.pop == null ? '–' : `${d.pop}%`}</div>
              <div className="lo">{temp(d.loF, s.units)}</div>
              <div className="range"><div style={row(d)} /></div>
              <div className="hi">{d.hiEstimated ? '~' : ''}{temp(d.hiF, s.units)}</div>
              <ChevronDown className="day-chevron" size={18} aria-hidden="true" />
            </button>
            <div id={`day-detail-${d.date}`} className="day-card-detail" aria-hidden={i !== expandedDay}>
              <div className="day-card-detail-inner">
                <div className="day-card-detail-content">
                  <div className="day-card-date">{d.dateLabel}</div>
                  <div className="day-card-name">{d.name}</div>
                  <p className="day-card-summary">{d.summary}</p>
                  <div className="day-card-stats">
                    <div><span>Rain</span><strong>{d.pop == null ? '–' : `${d.pop}%`}</strong></div>
                    <div><span>Wind</span><strong>{d.windMph == null ? '–' : `${d.windMph} mph`}</strong></div>
                  </div>
                  {d.source && <div className="provenance">{d.highFrom ? `Text from ${d.source}. High from ${d.highFrom}.` : `From ${d.source}.`}</div>}
                  {i === expandedDay && <ForecastInsights data={outdoor?.data ?? null} loading={!outdoor && (s.showPhotoSky || s.showOutdoorHealth)} timeZone={f.timeZone} settings={s} change={forecastChange} date={d.date} />}
                </div>
              </div>
            </div>
            </div>
          ))}
        </div>
        <div className="day-panel">
          {p.slots.map((di, k) => {
            const d = days[Math.min(di, days.length - 1)];
            return (
              <div key={k} className="pane" style={{
                opacity: k === p.active ? 1 : 0, transform: `translateX(${p.x[k]}px)`,
                transition: p.noTr === k ? 'none' : TRANSITION, pointerEvents: k === p.active ? 'auto' : 'none',
              }}>
                <div className="date">{d.dateLabel}</div>
                <div className="name">{d.name}</div>
                <div className="big-icon"><Icon kind={d.icon} /></div>
                <div className="temps"><div className="h">{d.hiEstimated ? '~' : ''}{temp(d.hiF, s.units)}</div><div className="l">{temp(d.loF, s.units)}</div></div>
                <div className="summary">{d.summary}</div>
                {d.source && <div className="provenance">{d.highFrom ? `Text from ${d.source}. High from ${d.highFrom}.` : `From ${d.source}.`}</div>}
                <div className="stats">
                  <div><div className="cap">Rain</div><div className="val pop">{d.pop == null ? '–' : `${d.pop}%`}</div></div>
                  <div><div className="cap">Wind</div><div className="val">{d.windMph == null ? '–' : `${d.windMph} mph`}</div></div>
                </div>
                {di === expandedDay && <ForecastInsights data={outdoor?.data ?? null} loading={!outdoor && (s.showPhotoSky || s.showOutdoorHealth)} timeZone={f.timeZone} settings={s} change={forecastChange} date={d.date} />}
              </div>
            );
          })}
        </div>
      </div>}
    </div>
  );
}
