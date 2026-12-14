import { hourSources, Pending, StaleNote } from './shared';
import { Icon } from '@/components/ui';
import { chanceBar, chanceLabel, currentForecastHour, hourlyOutlook, hourlySlots } from '@/lib/forecast';
import { clock, dateKey, temp, weekdayShort } from '@/lib/format';
import { Fragment, useEffect, useRef, useState } from 'react';
import { useSettings } from '@/lib/settings';
import type { Weather } from '@/lib/useWeather';

export function HourlyScreen({ weather, selected, onSelect }: { weather: Weather; selected: number | null; onSelect: (i: number) => void }) {
  const { s } = useSettings();
  const f = weather.forecast;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const [collapsed, setCollapsed] = useState<string | null>(null);
  const selectedHourRef = useRef<HTMLButtonElement>(null);
  const selectedStart = selected == null ? null : f?.hours[selected]?.start;
  useEffect(() => {
    if (selectedStart) {
      selectedHourRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [selectedStart]);
  if (!f || !f.hours.length) return <Pending weather={weather} />;
  const hours = f.hours.slice(0, 31);
  const slots = hourlySlots(hours, 62);
  const sel = Math.min(selected ?? 0, hours.length - 1);
  const today = dateKey(new Date(now), f.timeZone);
  const time = (start: string) => currentForecastHour(start, now) ? 'Now' : label(start);
  const label = (iso: string) => clock(new Date(iso), f.timeZone);

  return (
    <div className="screen hourly">
      <div className="head">
        <h1 className="title">Hourly</h1>
        <div className="sub">{hourlyOutlook(hours, label)}</div>
        {weather.now?.kind === 'observation' && !weather.staleSince && /snow|flurr/i.test(weather.now.condition) &&
          <strong>{weather.now.condition} observed at {clock(new Date(weather.now.at), f.timeZone)}</strong>}
        <StaleNote weather={weather} />
      </div>
      <div className="hour-strip">
        {slots.map((slot, slotIndex) => {
          const start = slot.kind === 'forecast' ? slot.hour.start : slot.start;
          const d = new Date(start);
          const previous = slots[slotIndex - 1];
          const previousStart = previous?.kind === 'forecast' ? previous.hour.start : previous?.start;
          const newDay = !!previousStart && dateKey(d, f.timeZone) !== dateKey(new Date(previousStart), f.timeZone);
          const dayName = dateKey(d, f.timeZone) === today ? 'Today' : weekdayShort(d, f.timeZone);
          const h = slot.kind === 'forecast' ? slot.hour : null;
          const i = h ? hours.indexOf(h) : -1;
          const expanded = i === sel && collapsed !== start;
          return (
            <Fragment key={start}>
            {(slotIndex === 0 || newDay) && <div className="hour-day-heading">{dayName}</div>}
            {!h ? <div className={`hour hour-missing${newDay ? ' new-day' : ''}`} aria-label={`${dayName} ${label(start)}, forecast unavailable`}>
              <div className="day">{newDay ? dayName : ''}</div><div className="time">{label(start)}</div>
              <div className="missing-message">Forecast unavailable</div>
            </div> :
            <button type="button" ref={i === sel ? selectedHourRef : undefined} onClick={() => {
              setCollapsed(expanded ? start : null);
              onSelect(i);
            }} aria-pressed={i === sel} aria-expanded={expanded}
              aria-label={`${dayName} ${time(h.start)}, ${temp(h.tempF, s.units)}, ${h.condition}, ${chanceLabel(h)}, wind ${h.windMph == null ? 'unavailable' : `${h.windMph} miles per hour`}${expanded ? `. ${hourSources(h)}` : ''}`}
              className={`hour${i === sel ? (expanded ? ' sel' : ' sel collapsed') : ''}${newDay ? ' new-day' : ''}${currentForecastHour(start, now) ? ' now' : ''}`}>
              <div className="day">{i === 0 || newDay ? dayName : ''}</div>
              <div className="time">{time(h.start)}</div>
              <div className="ico"><Icon kind={h.icon} /></div>
              <div className="deg">{temp(h.tempF, s.units)}</div>
              <div className="foot">
                <div className="pop">{chanceLabel(h)}</div>
                <div className="bar"><div style={{ width: `${chanceBar(h) ?? 0}%` }} /></div>
                <div className="wind"><span className="hour-metric-label">Wind </span>{h.windMph == null ? '–' : `${h.windVariable ? 'Var ' : ''}${h.windMph} mph`}</div>
              </div>
              <div className="hour-condition">{h.condition}</div>
              <div className="hour-mobile-detail" aria-hidden={!expanded}>
                <div className="hour-mobile-detail-inner"><span>{hourSources(h)}</span></div>
              </div>
            </button>}
            </Fragment>
          );
        })}
      </div>
      <div className="provenance">{time(hours[sel].start)}: {hourSources(hours[sel])}</div>
    </div>
  );
}
