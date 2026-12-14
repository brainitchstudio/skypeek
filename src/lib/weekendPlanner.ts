import { dateKey, hourOf } from './format';
import type { Day, Hour, WeatherAlert } from './types';

type Range = { min: number; max: number };
export type WeekendWindow = {
  date: string; start: string; end: string; score: number;
  rainPct: Range; windMph: Range; tempF: Range;
};

export type WeekendPlan = {
  days: Day[];
  bestDay: string | null;
  hasHourly: boolean;
  comparable: boolean;
  usableDates: string[];
  windows: WeekendWindow[];
  coverage: { through: string | null; hours: number; missingRainHours: number };
};

const dayNumber = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
const thunder = (h: Hour) => !!h.thunderPossible || h.icon === 'storm' || /thunder/i.test(h.condition);
const range = (values: number[]): Range => ({ min: Math.min(...values), max: Math.max(...values) });

/** The current weekend on Saturday, otherwise the next complete weekend. */
export function weekendPlan(days: Day[], hours: Hour[], timeZone: string, now = new Date(), alerts: WeatherAlert[] = [], includeToday = false): WeekendPlan | null {
  const today = dateKey(now, timeZone);
  const todayNumber = dayNumber(today);
  const offset = includeToday && todayNumber === 0 ? -1 : (6 - todayNumber + 7) % 7;
  const saturday = new Date(Date.parse(`${today}T12:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
  const sunday = new Date(Date.parse(`${saturday}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const weekend = [saturday, sunday].filter(date => date >= today).map(date => days.find(d => d.date === date)).filter((d): d is Day => !!d);
  if (!weekend.length) return null;

  const activeAlerts = alerts.filter(a => !a.cancelled && (a.endsAt == null || a.endsAt > now.getTime()));
  const blockingAlertAt = (at: number) => activeAlerts.some(a => a.level !== 'Statement' && (a.endsAt == null || a.endsAt > at));
  const weekendHours = hours.filter(h => [saturday, sunday].includes(dateKey(new Date(h.start), timeZone)) && Date.parse(h.start) >= now.getTime());
  const coverage = {
    through: weekendHours.length ? new Date(Math.max(...weekendHours.map(h => Date.parse(h.start))) + 3_600_000).toISOString() : null,
    hours: weekendHours.length,
    missingRainHours: weekendHours.filter(h => h.pop == null || h.popKind != null).length,
  };

  // Unknown inputs must not win by looking like ideal weather.
  const dayScore = (d: Day) => d.pop == null || d.windMph == null || d.hiF == null ? -Infinity
    : 100 - d.pop - Math.max(0, d.windMph - 12) * 2 - Math.max(0, 50 - d.hiF) - Math.max(0, d.hiF - 90);
  const ranked = weekend.filter(d => {
    const datedHours = weekendHours.filter(h => dateKey(new Date(h.start), timeZone) === d.date && hourOf(new Date(h.start), timeZone) >= 8 && hourOf(new Date(h.start), timeZone) < 20);
    const firstHour = datedHours.length ? Math.min(...datedHours.map(h => Date.parse(h.start))) : Date.parse(`${d.date}T12:00:00Z`);
    if (d.date === today && hourOf(now, timeZone) >= 20) return false;
    if (/freezing rain|ice storm|blizzard|sleet|thunder/i.test(d.condition ?? d.summary)) return false;
    return Number.isFinite(dayScore(d)) && !datedHours.some(h => thunder(h) || /freezing rain|ice storm|blizzard|sleet/i.test(h.condition)) && !blockingAlertAt(firstHour);
  }).sort((a, b) => dayScore(b) - dayScore(a));
  // Similar suitability scores can hide a trade-off, such as warmer but wetter.
  const [a, b] = ranked;
  const comparable = ranked.length === 2 && Math.abs(dayScore(a) - dayScore(b)) < 5 &&
    Math.abs(a.hiF! - b.hiF!) <= 5 && Math.abs(a.windMph! - b.windMph!) <= 5 &&
    Math.abs(a.pop! - b.pop!) <= 10 && a.icon === b.icon;
  const windows: WeekendPlan['windows'] = [];
  let hasHourly = false;
  const usableDates = new Set<string>();
  for (const date of [saturday, sunday]) {
    const candidates = hours.filter(h => dateKey(new Date(h.start), timeZone) === date && hourOf(new Date(h.start), timeZone) >= 8 && hourOf(new Date(h.start), timeZone) < 20 && Date.parse(h.start) >= now.getTime()).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (let i = 0; i + 2 < candidates.length; i++) {
      const slice = candidates.slice(i, i + 3);
      if (slice.some((h, j) => j > 0 && Date.parse(h.start) - Date.parse(slice[j - 1].start) !== 3_600_000)) continue;
      hasHourly = true;
      if (slice.some(h => h.pop == null || h.windMph == null || h.popKind != null || !Number.isFinite(h.tempF))) {
        continue;
      }
      usableDates.add(date);
      if (slice.some(h => thunder(h) || /freezing rain|ice storm|blizzard|sleet|heavy snow/i.test(h.condition) || (h.snowPct ?? 0) >= 60 || h.pop! >= 60) || blockingAlertAt(Date.parse(slice[0].start))) continue;
      const score = slice.reduce((sum, h) => sum + 100 - h.pop! - Math.max(0, h.windMph! - 12) * 2 - Math.max(0, 50 - h.tempF) - Math.max(0, h.tempF - 85), 0) / 3;
      if (score >= 55) windows.push({
        date, start: slice[0].start, end: new Date(Date.parse(slice[2].start) + 3_600_000).toISOString(), score,
        rainPct: range(slice.map(h => h.pop!)), windMph: range(slice.map(h => h.windMph!)), tempF: range(slice.map(h => h.tempF)),
      });
    }
  }
  windows.sort((a, b) => b.score - a.score || a.start.localeCompare(b.start));
  const primary = windows[0];
  const backup = primary && windows.find(w => Date.parse(w.start) >= Date.parse(primary.end) || Date.parse(w.end) <= Date.parse(primary.start));
  return { days: weekend, bestDay: ranked.length === 2 && dayScore(ranked[0]) >= 50 && dayScore(ranked[0]) - dayScore(ranked[1]) >= 5 ? ranked[0].date : null,
    hasHourly, usableDates: [...usableDates], comparable, windows: [primary, backup].filter((w): w is WeekendWindow => !!w), coverage };
}
