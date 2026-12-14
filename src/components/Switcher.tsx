import { BookOpen, CalendarDays, ChartNoAxesColumn, Gift, Radar, Settings, Sun, TriangleAlert, type LucideIcon } from 'lucide-react';
import { PlaceMenu } from './PlaceMenu';
import type { Screen } from '@/lib/settings';
import type { Place } from '@/lib/types';

export const NAV_ITEMS: [Exclude<Screen, 'alertDetail'>, string, LucideIcon][] = [
  ['today', 'Today', Sun], ['hourly', 'Hourly', ChartNoAxesColumn], ['days', 'Look Ahead', CalendarDays],
  ['radar', 'Radar', Radar], ['alerts', 'Alerts', TriangleAlert], ['santa', 'Santa Tracker', Gift], ['guide', 'Explore SkyPeek', BookOpen], ['settings', 'Settings', Settings],
];

export function Switcher({ active, badge, onSelect, place, santaOpen }: {
  active: string; badge: boolean; onSelect: (k: Screen) => void; place: Place; santaOpen: boolean;
}) {
  return (
    <nav className="switcher" aria-label="Main">
      <PlaceMenu place={place} />
      <span className="dock-sep" />
      {NAV_ITEMS.filter(([k]) => k !== 'santa' || santaOpen).map(([k, label, Glyph]) => {
        const on = k === active;
        return (
          <button key={k} type="button" className={on ? 'on' : ''} aria-label={label} aria-current={on ? 'page' : undefined} onClick={() => onSelect(k)}>
            <Glyph size={18} aria-hidden />
            {k === 'alerts' && badge && !on && <span className="dot" />}
            <span className="tip tip-up">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
