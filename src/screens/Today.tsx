import { ArrowUpRight, ChevronRight, Gift, TriangleAlert } from 'lucide-react';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { TodayLocation } from '@/components/LocationPicker';
import { TodayBackground } from '@/components/TodayBackground';
import { ChristmasDecor } from '@/components/ChristmasDecor';
import { Pending, StaleNote, type ScreenProps } from './shared';
import { Icon } from '@/components/ui';
import { todaySummary } from '@/lib/forecast';
import { clock, dateKey, iconFor, temp, weekdayLong, type Units } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { todayScene } from '@/lib/todayScene';
import { isChristmasSeason } from '@/lib/christmasMode';
import { isSantaTrackerOpen, lastVisitedStop } from '@/lib/santaTracker';
import { useSantaFeed } from '@/lib/useSantaFeed';
import type { WeatherAlert } from '@/lib/types';
import { PROVIDER_NAMES, type NowConditions } from '@/weather/service';

/** Says where the big number came from, so an estimate never reads as a measurement. */
export function CurrentSource({ current, tz, units }: { current: NowConditions | null; tz: string; units: Units }) {
  if (!current || current.kind === 'forecast') return <div className="live-note">Forecast for this hour</div>;
  const observed = current.kind === 'observation';
  const stamp = `${observed ? 'Observed' : 'Estimated'} at ${clock(new Date(current.at), tz)}`;
  const metric = units === 'C';
  const distance = current.distanceKm;
  const away = distance != null && Number.isFinite(distance) && distance >= 0
    ? `${Math.round(distance * (metric ? 1 : 0.621371))} ${metric ? 'km' : 'mi'} away` : null;
  const sources = current.sources.map(p => PROVIDER_NAMES[p]).join(', ');
  const detail = observed && current.stationId
    ? [`Station ${current.stationId}`, away].filter(Boolean).join(' · ')
    : sources;
  if (!detail) return <div className="live-note">{stamp}</div>;
  return <details className="live-note current-source">
    <summary>{stamp}</summary>
    <div>{detail}</div>
  </details>;
}

function TodaySantaAlert({ nav, clockNow }: { nav: ScreenProps['nav']; clockNow: Date }) {
  const { feed, live, now } = useSantaFeed(isSantaTrackerOpen(clockNow));
  if (!live || !feed) return null;
  const stop = lastVisitedStop(feed, now);
  const stopName = stop ? `${stop.city}${stop.region ? `, ${stop.region}` : ''}` : null;

  return <button type="button" className="today-santa-alert" onClick={() => nav('santa')}>
    <span className="today-santa-alert-icon" aria-hidden="true"><Gift size={22} strokeWidth={1.8} /></span>
    <span className="today-santa-alert-copy">
      <span className="today-santa-alert-label"><i />SANTA TRACKER / LIVE</span>
      <strong>Santa is on the move</strong>
      <span>{stopName ? `Last stop: ${stopName}` : 'His latest reported position is ready to explore.'}</span>
    </span>
    <span className="today-santa-alert-link">See where he is now <ArrowUpRight size={17} aria-hidden /></span>
  </button>;
}

export function TodayScreen({ preview, welcome, weather, nav, banner, onHour }: ScreenProps & { preview?: boolean; welcome?: React.ReactNode; banner?: WeatherAlert; onHour: (i: number) => void }) {
  const { s } = useSettings();
  const { forecast: f, now: current } = weather;
  const [clockNow, setClockNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const weekday = useMemo(() => f && weekdayLong(clockNow, f.timeZone), [f, clockNow]);
  if (!f || !f.hours.length) return <div className="screen today-loading">{welcome}<TodayLocation preview={preview} /><Pending weather={weather} /></div>;

  const now = f.hours[0];
  const localDate = dateKey(clockNow, f.timeZone);
  const today = f.days.find(day => day.date === localDate);
  const range = [
    today?.hiF != null && `High ${today.hiEstimated ? '~' : ''}${temp(today.hiF, s.units)}`,
    today?.loF != null && `Low ${temp(today.loF, s.units)}`,
  ].filter(Boolean).join(' · ');
  const condition = current?.condition || now.condition;
  const scene = todayScene(clockNow, f.timeZone, condition, current?.windMph ?? now.windMph, current?.tempF ?? now.tempF,
    !current || current.kind === 'forecast', now.isDaytime);
  const mixed = now.agreement === 'low' ? 'Forecast sources disagree on the next few hours.' : null;
  const christmas = s.christmasMode && isChristmasSeason(clockNow);

  return (
    <div className={`screen today today-${scene.time}${christmas ? ' today-christmas' : ''}`} data-weather={scene.weather}>
      <TodayBackground scene={scene} />
      {christmas && <ChristmasDecor night={scene.time === 'night'} />}
      {welcome}
      {mixed && <div className="live-note">{mixed}</div>}
      <StaleNote weather={weather} />
      {banner && (
        <button type="button" className="banner" style={{ background: banner.color, color: banner.fg }} onClick={() => nav('alertDetail', { alertId: banner.id })}>
          <TriangleAlert size={16} aria-hidden /><span>{banner.title}{banner.until && ` · ${banner.until}`}</span><ChevronRight size={16} aria-hidden />
        </button>
      )}
      <TodaySantaAlert nav={nav} clockNow={clockNow} />
      <div className="today-hero">
        <div className="today-temp">{temp(current?.tempF ?? now.tempF, s.units)}</div>
        <TodayLocation preview={preview} weekday={weekday} />
        <CurrentSource units={s.units} tz={f.timeZone} current={current} />
        <div className="today-cond">
          <Icon kind={current && current.kind !== 'forecast' ? iconFor(current.condition, now.isDaytime) : now.icon} />
          <div className="capitalize">{condition}</div>
          {range && <div className="muted">{range}</div>}
        </div>
        <div className="today-summary">
          {todaySummary(f, s.units).map((sentence, i) => <Fragment key={i}>{i > 0 && ' '}<span>{sentence}</span></Fragment>)}
        </div>
      </div>
      <div className="hour-preview-title">Hourly forecast</div>
      <div className="today-hours" role="group" aria-label="Hourly forecast">
        {f.hours.slice(0, 6).map((h, i) => (
          <button type="button" key={h.start} aria-label={[clock(new Date(h.start), f.timeZone), h.condition, temp(h.tempF, s.units)].join(', ')} onClick={() => onHour(i)}>
            <div className="t">{clock(new Date(h.start), f.timeZone)}</div>
            <Icon kind={h.icon} />
            <div className="v">{temp(h.tempF, s.units)}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
