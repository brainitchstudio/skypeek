import { describe, expect, it } from 'vitest';
import { weekendPlan } from './weekendPlanner';
import type { Day, Hour, WeatherAlert } from './types';

const day = (date: string, pop: number | null): Day => ({ date, short: date, name: date, dateLabel: date, hiF: 70, loF: 50, icon: 'sun', pop, windMph: 5, summary: '' });
const hour = (start: string, pop: number | null): Hour => ({ start, tempF: 70, icon: 'sun', condition: 'Clear', isDaytime: true, pop, windMph: 5 });
const warning = (endsAt: number): WeatherAlert => ({ id: 'warning', level: 'Warning', title: 'Severe Thunderstorm Warning', endsAt } as WeatherAlert);

describe('weekend planner', () => {
  it('uses the next complete weekend on Sunday and keeps missing rain data unknown', () => {
    const plan = weekendPlan([day('2026-12-05', null), day('2026-12-06', 30)], [], 'America/Chicago', new Date('2026-11-29T18:00:00Z'))!;
    expect(plan.days.map(d => d.date)).toEqual(['2026-12-05', '2026-12-06']);
    expect(plan.bestDay).toBeNull();
  });

  it('offers a window only from three consecutive future hours with known rain chance', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const hours = [hour('2026-11-28T10:00:00-06:00', 20), hour('2026-11-28T11:00:00-06:00', 10), hour('2026-11-28T12:00:00-06:00', 10)];
    const plan = weekendPlan([day('2026-11-28', 20), day('2026-11-29', 50)], hours, 'America/Chicago', now)!;
    expect(plan.windows[0]?.date).toBe('2026-11-28');
    expect(weekendPlan(plan.days, [hours[0], { ...hours[1], pop: null }, hours[2]], 'America/Chicago', now)?.windows).toEqual([]);
    const rainy = weekendPlan(plan.days, hours.map(h => ({ ...h, pop: 95 })), 'America/Chicago', now)!;
    expect(rainy.hasHourly).toBe(true);
    expect(rainy.windows).toEqual([]);
    const scattered = weekendPlan(plan.days, [hours[0], hours[2], hour('2026-11-28T15:00:00-06:00', 20)], 'America/Chicago', now)!;
    expect(scattered.hasHourly).toBe(false);
  });

  it('explains the best window and finds a nonoverlapping backup', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const hours = Array.from({ length: 6 }, (_, i) => ({ ...hour(`2026-11-28T${String(8 + i).padStart(2, '0')}:00:00-06:00`, 10 + i * 5), tempF: 65 + i, windMph: 5 + i }));
    const plan = weekendPlan([day('2026-11-28', 20), day('2026-11-29', 50)], hours, 'America/Chicago', now)!;
    expect(plan.windows).toHaveLength(2);
    expect(plan.windows[0]).toMatchObject({ rainPct: { min: 10, max: 20 }, windMph: { min: 5, max: 7 }, tempF: { min: 65, max: 67 } });
    expect(Date.parse(plan.windows[1].start)).toBeGreaterThanOrEqual(Date.parse(plan.windows[0].end));
    expect(plan.coverage).toEqual({ through: '2026-11-28T20:00:00.000Z', hours: 6, missingRainHours: 0 });
  });

  it('does not suggest thunderstorm hours or windows covered by a current warning', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const hours = [hour('2026-11-28T10:00:00-06:00', 20), hour('2026-11-28T11:00:00-06:00', 20), hour('2026-11-28T12:00:00-06:00', 20)];
    const days = [day('2026-11-28', 20), day('2026-11-29', 50)];
    expect(weekendPlan(days, [hours[0], { ...hours[1], thunderPossible: true }, hours[2]], 'America/Chicago', now)?.windows).toEqual([]);
    expect(weekendPlan(days, hours, 'America/Chicago', now, [warning(Date.parse('2026-11-28T12:00:00-06:00'))])?.windows).toEqual([]);
    expect(weekendPlan(days, hours, 'America/Chicago', now, [warning(Date.parse('2026-11-28T09:00:00-06:00'))])?.windows).toHaveLength(1);
    const nightThunder = hour('2026-11-28T02:00:00-06:00', 20);
    expect(weekendPlan(days, [{ ...nightThunder, thunderPossible: true }, ...hours], 'America/Chicago', now)?.bestDay).toBe('2026-11-28');
  });

  it('reports missing rain coverage without treating it as zero chance', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const hours = [hour('2026-11-28T10:00:00-06:00', null), hour('2026-11-28T11:00:00-06:00', 20)];
    const plan = weekendPlan([day('2026-11-28', 20)], hours, 'America/Chicago', now)!;
    expect(plan.coverage).toEqual({ through: '2026-11-28T18:00:00.000Z', hours: 2, missingRainHours: 1 });
    expect(plan.windows).toEqual([]);
  });
});

describe('outdoor timing across weekend boundaries', () => {
  const days = [day('2026-11-28', 5), day('2026-11-29', 40)];
  const hours = [10, 11, 12].map(h => hour('2026-11-28T' + h + ':00:00Z', 5));
  const start = new Date('2026-11-28T09:00:00Z');

  it('supports rest of Sunday without reintroducing Saturday', () => {
    const plan = weekendPlan(days, [], 'UTC', new Date('2026-11-29T08:00:00Z'), [], true);
    expect(plan?.days).toEqual([days[1]]);
  });

  it('expires a window and stops ranking Saturday after outdoor hours', () => {
    expect(weekendPlan(days, hours, 'UTC', start)?.windows).toHaveLength(1);
    const late = weekendPlan(days, hours, 'UTC', new Date('2026-11-28T21:00:00Z'));
    expect(late?.windows).toHaveLength(0);
    expect(late?.bestDay).toBeNull();
  });

  it('separates incomplete coverage from unsuitable conditions', () => {
    const rainOnly = hours.map(h => ({ ...h, popKind: 'rain' as const }));
    expect(weekendPlan(days, rainOnly, 'UTC', start)).toMatchObject({ hasHourly: true, usableDates: [], windows: [] });
    const ice = hours.map(h => ({ ...h, condition: 'Freezing Rain' }));
    expect(weekendPlan(days, ice, 'UTC', start)).toMatchObject({ usableDates: [days[0].date], windows: [], bestDay: null });
  });
});

it('does not describe a warmer but wetter weekend day as similar on score alone', () => {
  const days = [{ ...day('2026-11-28', 5), hiF: 35 }, day('2026-11-29', 20)];
  expect(weekendPlan(days, [], 'UTC', new Date('2026-11-27T12:00Z'))?.comparable).toBe(false);
});
