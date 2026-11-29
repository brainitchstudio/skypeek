import { dateKey, hourOf } from './format';
import type { Day, Hour } from './types';

export type WeekendPlan = {
  days: Day[];
  bestDay: string | null;
  hasHourly: boolean;
  windows: { date: string; start: string; end: string; score: number }[];
};

const dayNumber = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

/** The current weekend on Saturday, otherwise the next complete weekend. */
export function weekendPlan(days: Day[], hours: Hour[], timeZone: string, now = new Date()): WeekendPlan | null {
  const today = dateKey(now, timeZone);
  const todayNumber = dayNumber(today);
  const offset = (6 - todayNumber + 7) % 7;
  const saturday = new Date(Date.parse(`${today}T12:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
  const sunday = new Date(Date.parse(`${saturday}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const weekend = [saturday, sunday].filter(date => date >= today).map(date => days.find(d => d.date === date)).filter((d): d is Day => !!d);
  if (!weekend.length) return null;

  // Unknown inputs must not win by looking like ideal weather.
  const dayScore = (d: Day) => d.pop == null || d.windMph == null || d.hiF == null ? -Infinity
    : 100 - d.pop - Math.max(0, d.windMph - 12) * 2 - Math.max(0, 50 - d.hiF) - Math.max(0, d.hiF - 90);
  const ranked = weekend.filter(d => Number.isFinite(dayScore(d))).sort((a, b) => dayScore(b) - dayScore(a));
  const windows: WeekendPlan['windows'] = [];
  let hasHourly = false;
  for (const date of [saturday, sunday]) {
    const candidates = hours.filter(h => dateKey(new Date(h.start), timeZone) === date && hourOf(new Date(h.start), timeZone) >= 8 && hourOf(new Date(h.start), timeZone) < 20 && Date.parse(h.start) >= now.getTime()).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (let i = 0; i + 2 < candidates.length; i++) {
      const slice = candidates.slice(i, i + 3);
      if (slice.some((h, j) => j > 0 && Date.parse(h.start) - Date.parse(slice[j - 1].start) !== 3_600_000)) continue;
      hasHourly = true;
      if (slice.some(h => h.pop == null || h.windMph == null || h.popKind != null)) continue;
      const score = slice.reduce((sum, h) => sum + 100 - h.pop! - Math.max(0, h.windMph! - 12) * 2 - Math.max(0, 50 - h.tempF) - Math.max(0, h.tempF - 85), 0) / 3;
      if (score >= 55) windows.push({ date, start: slice[0].start, end: new Date(Date.parse(slice[2].start) + 3_600_000).toISOString(), score });
    }
  }
  windows.sort((a, b) => b.score - a.score);
  return { days: weekend, bestDay: ranked.length === 2 && dayScore(ranked[0]) >= 50 && dayScore(ranked[0]) - dayScore(ranked[1]) >= 5 ? ranked[0].date : null, hasHourly, windows: windows.slice(0, 2) };
}
