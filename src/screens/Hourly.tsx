import { hourSources, Pending, StaleNote } from './shared';
import { Icon } from '@/components/ui';
import { hourlyOutlook, hourlySlots } from '@/lib/forecast';
import { clock, dateKey, temp, weekdayShort } from '@/lib/format';
import { Fragment, useEffect, useRef } from 'react';
import { useSettings } from '@/lib/settings';
import { useTelemetry } from '@/lib/telemetry';
import { useOutdoorDetails } from '@/lib/outdoorDetails';
import type { useForecastChanges } from '@/lib/forecastChanges';
import type { Place } from '@/lib/types';
import { ForecastInsights } from './ForecastInsights';
import type { Weather } from '@/lib/useWeather';

export function HourlyScreen({ weather, selected, onSelect, place, forecastChange }: { weather: Weather; selected: number | null; onSelect: (i: number) => void; place: Place; forecastChange: ReturnType<typeof useForecastChanges> }) {
  const { s } = useSettings();
  const { track } = useTelemetry();
  const f = weather.forecast;
  const selectedHour = f?.hours[Math.min(selected ?? 0, Math.max(0, f.hours.length - 1))];
  const date = selectedHour && f ? dateKey(new Date(selectedHour.start), f.timeZone) : '';
  const outdoor = useOutdoorDetails(place, date, !!selectedHour && s.showPhotoSky, !!selectedHour && s.showOutdoorHealth);
  const selectedHourRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (window.matchMedia('(max-width: 700px)').matches) {
      selectedHourRef.current?.scrollIntoView({ block: 'center' });
    }
  }, [selected, f]);
  if (!f || !f.hours.length) return <Pending weather={weather} />;
  const hours = f.hours.slice(0, 31);
  const slots = hourlySlots(hours, 62);
  const sel = Math.min(selected ?? 0, hours.length - 1);
  const label = (iso: string) => clock(new Date(iso), f.timeZone);

  return (
    <div className="screen hourly">
      <div className="head">
        <h1 className="title">Hourly</h1>
        <div className="sub">{hourlyOutlook(hours, label)}</div>
        <StaleNote weather={weather} />
      </div>
      <div className="hour-strip">
        {slots.map((slot, slotIndex) => {
          const start = slot.kind === 'forecast' ? slot.hour.start : slot.start;
          const d = new Date(start);
          const previous = slots[slotIndex - 1];
          const previousStart = previous?.kind === 'forecast' ? previous.hour.start : previous?.start;
          const newDay = !!previousStart && dateKey(d, f.timeZone) !== dateKey(new Date(previousStart), f.timeZone);
          const dayName = slotIndex === 0 ? 'Today' : weekdayShort(d, f.timeZone);
          const h = slot.kind === 'forecast' ? slot.hour : null;
          const i = h ? hours.indexOf(h) : -1;
          return (
            <Fragment key={start}>
            {(slotIndex === 0 || newDay) && <div className="hour-day-heading">{dayName}</div>}
            {!h ? <div className={`hour hour-missing${newDay ? ' new-day' : ''}`} aria-label={`${dayName} ${label(start)}, forecast unavailable`}>
              <div className="day">{newDay ? dayName : ''}</div><div className="time">{label(start)}</div>
              <div className="missing-message">Forecast unavailable</div>
            </div> :
            <button type="button" ref={i === sel ? selectedHourRef : undefined} onClick={() => { track({ name: 'feature_used', detail: 'hour_selected' }); onSelect(i); }} aria-pressed={i === sel}
              aria-label={`${dayName} ${i === 0 ? 'now' : label(h.start)}, ${temp(h.tempF, s.units)}, ${h.condition}, rain chance ${h.pop == null ? 'unavailable' : `${h.pop}%`}, wind ${h.windMph == null ? 'unavailable' : `${h.windMph} miles per hour`}${i === sel ? `. ${hourSources(h)}` : ''}`}
              className={`hour${i === sel ? ' sel' : ''}${newDay ? ' new-day' : ''}${i === 0 ? ' now' : ''}`}>
              <div className="day">{i === 0 ? 'Today' : newDay ? dayName : ''}</div>
              <div className="time">{i === 0 ? 'Now' : label(h.start)}</div>
              <div className="ico"><Icon kind={h.icon} /></div>
              <div className="deg">{temp(h.tempF, s.units)}</div>
              <div className="foot">
                <div className="pop"><span className="hour-metric-label">Rain </span>{h.pop == null ? '–' : `${h.pop}%${h.popKind ? '*' : ''}`}</div>
                <div className="bar"><div style={{ width: `${h.pop ?? 0}%` }} /></div>
                <div className="wind"><span className="hour-metric-label">Wind </span>{h.windMph == null ? '–' : `${h.windVariable ? 'Var ' : ''}${h.windMph} mph`}</div>
              </div>
              <div className="hour-mobile-detail" aria-hidden={i !== sel}>
                <div className="hour-mobile-detail-inner"><strong>{h.condition}</strong><span>{hourSources(h)}</span></div>
              </div>
            </button>}
            {h && i === sel && <div className="hour-insights-mobile"><ForecastInsights data={outdoor?.data ?? null} loading={!outdoor && (s.showPhotoSky || s.showOutdoorHealth)} timeZone={f.timeZone} settings={s} change={forecastChange} date={date} hour={h.start} /></div>}
            </Fragment>
          );
        })}
      </div>
      <div className="hour-insights-desktop"><ForecastInsights data={outdoor?.data ?? null} loading={!outdoor && (s.showPhotoSky || s.showOutdoorHealth)} timeZone={f.timeZone} settings={s} change={forecastChange} date={date} hour={hours[sel].start} /></div>
      <div className="provenance">{sel === 0 ? 'Now' : label(hours[sel].start)}: {hourSources(hours[sel])}{hours.some(h => h.popKind) && !hours[sel].popKind ? ' * Not a normal hourly rain chance. Select that hour for details.' : ''}</div>
    </div>
  );
}
