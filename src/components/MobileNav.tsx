import { ChevronDown, MapPin, Menu, Ellipsis, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from './Switcher';
import { useLocation } from './LocationPicker';
import type { Screen } from '@/lib/settings';
import type { Place } from '@/lib/types';

const primary = new Set<Screen>(['today', 'hourly', 'radar', 'alerts']);
const barQuery = '(max-width: 700px) and (min-height: 550px)';

export function MobileNav({ active, badge, place, onSelect, santaOpen }: {
  active: Screen; badge: boolean; place: Place; onSelect: (screen: Screen) => void; santaOpen: boolean;
}) {
  const { openPicker } = useLocation();
  const [open, setOpen] = useState(false);
  const [bar, setBar] = useState(() => window.matchMedia(barQuery).matches);
  useEffect(() => {
    const media = window.matchMedia(barQuery);
    const resize = () => { setOpen(false); setBar(media.matches); };
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  const trigger = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);
  const current = active === 'alertDetail' ? 'alerts' : active;

  useEffect(() => {
    if (!open) return;
    const behind = Array.from(document.querySelectorAll<HTMLElement>('.app > .screen, .app > .switcher-wrap, .mobile-primary'));
    behind.forEach(element => { element.inert = true; });
    firstItem.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const desktop = window.matchMedia('(min-width: 701px)');
    const dismiss = () => setOpen(false);
    desktop.addEventListener('change', dismiss);
    return () => {
      behind.forEach(element => { element.inert = false; });
      desktop.removeEventListener('change', dismiss);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const close = () => { setOpen(false); trigger.current?.focus(); };

  return (
    <div className={bar ? 'mobile-nav mobile-bar' : 'mobile-nav'}>
      {bar && <nav className="mobile-primary" aria-label="Main">
        {NAV_ITEMS.filter(([screen]) => primary.has(screen)).map(([screen, label, Glyph]) => (
          <button key={screen} type="button" aria-current={current === screen ? 'page' : undefined}
            aria-label={screen === 'alerts' && badge ? 'Alerts, active alerts' : label} onClick={() => onSelect(screen)}>
            <Glyph size={21} aria-hidden /><span>{label}</span>
            {screen === 'alerts' && badge && <i className="mobile-nav-alert-dot" aria-hidden />}
          </button>
        ))}
      </nav>}
      {open && <button tabIndex={-1} className="mobile-nav-backdrop" type="button" aria-label="Close menu" onClick={close} />}
      {open && (
        <nav className="mobile-nav-panel" aria-label="Mobile main">
          <div className="mobile-nav-heading"><strong>{bar ? 'More' : 'Menu'}</strong></div>
          <div className="mobile-nav-links">
            {NAV_ITEMS.filter(([screen]) => (!bar || !primary.has(screen)) && (screen !== 'santa' || santaOpen)).map(([screen, label, Glyph], index) => (
              <button key={screen} ref={index === 0 ? firstItem : undefined} type="button" className={current === screen ? 'on' : ''}
                aria-current={current === screen ? 'page' : undefined} onClick={() => { close(); onSelect(screen); }}>
                <Glyph size={20} aria-hidden /><span>{label}</span>
                {screen === 'alerts' && badge && <i className="mobile-nav-alert-dot" aria-label="Active alerts" />}
              </button>
            ))}
          </div>
          <div className="mobile-nav-places">
            <button type="button" className="mobile-nav-place-toggle" aria-haspopup="dialog" onClick={() => { close(); openPicker(); }}>
              <MapPin size={20} aria-hidden /><span><small>LOCATION</small>{place.name}</span><ChevronDown size={18} aria-hidden />
            </button>
          </div>
        </nav>
      )}
      <button ref={trigger} type="button" className="mobile-nav-trigger" aria-label={open ? 'Close menu' : bar ? 'More' : 'Open menu'} aria-current={bar && !primary.has(current) ? 'true' : undefined} aria-expanded={open}
        onClick={() => { if (open) close(); else setOpen(true); }}>
        {open ? <X size={23} aria-hidden /> : bar ? <Ellipsis size={21} aria-hidden /> : <Menu size={23} aria-hidden />}
        {bar && <span>{open ? 'Close' : 'More'}</span>}
        {!bar && badge && !open && <i className="mobile-nav-alert-dot" aria-label="Active alerts" />}
      </button>
    </div>
  );
}
