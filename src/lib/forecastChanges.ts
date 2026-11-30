'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Forecast, Place } from './types';

export type ForecastSnapshot = {
  fetchedAt: string;
  days: { date: string; hiF: number | null; hiEstimated?: boolean; pop: number | null; windMph: number | null }[];
  hours: { start: string; pop: number | null; popKind?: 'rain' | '3h' }[];
};
export type ForecastChange = { key: string; label: string; before: number; after: number; unit: '°F' | '%' | 'mph'; size: number };

const PREFIX = 'sky-peek-forecast-before-v1:';
const finite = (value: number | null): value is number => value != null && Number.isFinite(value);

export function forecastSnapshot(forecast: Forecast, fetchedAt: Date): ForecastSnapshot {
  return {
    fetchedAt: fetchedAt.toISOString(),
    days: forecast.days.slice(0, 10).map(({ date, hiF, hiEstimated, pop, windMph }) => ({ date, hiF, hiEstimated, pop, windMph })),
    hours: forecast.hours.slice(0, 48).map(({ start, pop, popKind }) => ({ start, pop, popKind })),
  };
}

/** Only compare the same target date or hour, and only values both forecasts supplied. */
export function forecastChanges(before: ForecastSnapshot, after: ForecastSnapshot): ForecastChange[] {
  if (Date.parse(after.fetchedAt) <= Date.parse(before.fetchedAt)) return [];
  const changes: ForecastChange[] = [];
  const previousDays = new Map(before.days.map(day => [day.date, day]));
  for (const day of after.days) {
    const prior = previousDays.get(day.date);
    if (!prior) continue;
    for (const [field, label, unit, threshold] of [
      ['hiF', 'high temperature', '°F', 1], ['pop', 'daily precipitation chance', '%', 5], ['windMph', 'wind', 'mph', 2],
    ] as const) {
      const oldValue = prior[field], newValue = day[field];
      if (field === 'hiF' && (prior.hiEstimated || day.hiEstimated)) continue;
      if (finite(oldValue) && finite(newValue) && Math.abs(newValue - oldValue) >= threshold)
        changes.push({ key: `${day.date}-${field}`, label: `${day.date} ${label}`, before: oldValue, after: newValue, unit, size: Math.abs(newValue - oldValue) / threshold });
    }
  }
  const previousHours = new Map(before.hours.map(hour => [hour.start, hour]));
  for (const hour of after.hours) {
    const prior = previousHours.get(hour.start);
    if (prior && !prior.popKind && !hour.popKind && finite(prior.pop) && finite(hour.pop) && Math.abs(hour.pop - prior.pop) >= 10)
      changes.push({ key: `${hour.start}-pop`, label: `${hour.start} hourly precipitation chance`, before: prior.pop, after: hour.pop, unit: '%', size: Math.abs(hour.pop - prior.pop) / 10 });
  }
  return changes.sort((a, b) => b.size - a.size).slice(0, 5);
}

function read(key: string): ForecastSnapshot | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as ForecastSnapshot | null;
    if (!value || !Number.isFinite(Date.parse(value.fetchedAt)) || !Array.isArray(value.days) || !Array.isArray(value.hours)) return null;
    const maybeNumber = (v: unknown) => v === null || typeof v === 'number' && Number.isFinite(v);
    if (!value.days.every(day => day && typeof day.date === 'string' && maybeNumber(day.hiF) && maybeNumber(day.pop) && maybeNumber(day.windMph))
      || !value.hours.every(hour => hour && typeof hour.start === 'string' && maybeNumber(hour.pop) && (!hour.popKind || hour.popKind === 'rain' || hour.popKind === '3h'))) return null;
    return value;
  } catch { return null; }
}

export function useForecastChanges(place: Place, forecast: Forecast | null, fetchedAt: Date | null, enabled: boolean) {
  const key = `${PREFIX}${place.id}:${place.lat.toFixed(3)},${place.lon.toFixed(3)}`;
  const [baseline, setBaseline] = useState<{ key: string; snapshot: ForecastSnapshot | null } | null>(null);
  const current = useMemo(() => forecast && fetchedAt ? forecastSnapshot(forecast, fetchedAt) : null, [forecast, fetchedAt]);
  useEffect(() => {
    if (enabled) setBaseline({ key, snapshot: read(key) });
  }, [key, enabled]);
  useEffect(() => {
    if (!enabled || !current || baseline?.key !== key) return;
    if (!baseline.snapshot || Date.parse(current.fetchedAt) > Date.parse(baseline.snapshot.fetchedAt)) {
      try { localStorage.setItem(key, JSON.stringify(current)); } catch { /* History is optional. */ }
    }
  }, [baseline, current, enabled, key]);
  return {
    before: baseline?.key === key ? baseline.snapshot : null,
    changes: baseline?.key === key && baseline.snapshot && current ? forecastChanges(baseline.snapshot, current) : [],
    current,
  };
}
