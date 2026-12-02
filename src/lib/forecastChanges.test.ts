import { expect, it } from 'vitest';
import { forecastChanges, type ForecastSnapshot } from './forecastChanges';

const before: ForecastSnapshot = {
  fetchedAt: '2026-11-30T12:00:00Z',
  days: [{ date: '2026-12-05', hiF: 60, pop: null, windMph: 8 }],
  hours: [{ start: '2026-12-05T14:00:00Z', pop: 20 }],
};

it('compares only matching targets with values in both real forecast snapshots', () => {
  const after: ForecastSnapshot = {
    fetchedAt: '2026-12-01T12:00:00Z',
    days: [
      { date: '2026-12-05', hiF: 64, pop: 30, windMph: 8 },
      { date: '2026-12-06', hiF: 75, pop: 80, windMph: 20 },
    ],
    hours: [{ start: '2026-12-05T14:00:00Z', pop: 40 }, { start: '2026-12-05T15:00:00Z', pop: 80 }],
  };
  expect(forecastChanges(before, after).map(change => change.key).sort()).toEqual(['2026-12-05-hiF', '2026-12-05T14:00:00Z-pop']);
  expect(forecastChanges(before, { ...after, hours: [{ ...after.hours[0], popKind: 'rain' }] }).map(change => change.key)).toEqual(['2026-12-05-hiF']);
  expect(forecastChanges(before, { ...after, days: [{ ...after.days[0], hiEstimated: true }] }).map(change => change.key)).toEqual(['2026-12-05T14:00:00Z-pop']);
  expect(forecastChanges(before, { ...after, fetchedAt: before.fetchedAt })).toEqual([]);
});

it('keeps changes for later selected days even when earlier days changed more', () => {
  const days = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, hiF: 60, pop: 10, windMph: 5 }));
  const earlier = { ...before, days, hours: [] };
  const later = { ...earlier, fetchedAt: '2026-12-01T12:00:00Z', days: days.map((day, i) => ({ ...day, hiF: day.hiF + (7 - i) })) };
  expect(forecastChanges(earlier, later).some(change => change.key === '2026-12-07-hiF')).toBe(true);
});
