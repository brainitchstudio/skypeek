import { useEffect, useState } from 'react';
import type { SantaFeed } from './santaTracker';

export function useSantaFeed(enabled = true) {
  const [feed, setFeed] = useState<SantaFeed | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch('/api/santa', { cache: 'no-store' });
        if (!response.ok) throw new Error('Santa feed unavailable');
        const data = await response.json() as SantaFeed;
        if (active) { setFeed(data); setError(false); }
      } catch {
        if (active) { setFeed(null); setError(true); }
      }
    };
    void refresh();
    const timer = window.setInterval(() => { setNow(Date.now()); void refresh(); }, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [enabled]);

  return { feed, error, now, live: enabled && feed?.phase === 'traveling' && !!feed.position && now - feed.observedAt < 30 * 60_000 };
}
