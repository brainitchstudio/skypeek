import { describe, expect, it } from 'vitest';
import { weekendPlan } from './weekendPlanner';
import type { Day, Hour } from './types';

const day = (date: string, pop: number | null): Day => ({ date, short: date, name: date, dateLabel: date, hiF: 70, loF: 50, icon: 'sun', pop, windMph: 5, summary: '' });
const hour = (start: string, pop: number | null): Hour => ({ start, tempF: 70, icon: 'sun', condition: 'Clear', isDaytime: true, pop, windMph: 5 });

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
});
