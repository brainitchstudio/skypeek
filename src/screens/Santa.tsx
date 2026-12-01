import { Gift, MapPin, Radio, Sparkles } from 'lucide-react';
import { SantaMap } from '@/components/SantaMap';
import { ChristmasGarland, ChristmasTree } from '@/components/ChristmasDecor';
import { lastVisitedStop, type SantaPoint } from '@/lib/santaTracker';
import { useSantaFeed } from '@/lib/useSantaFeed';
import type { Place } from '@/lib/types';
import './santa.css';

function milesBetween(a: SantaPoint, b: SantaPoint): number {
  const radians = Math.PI / 180;
  const lat = (b.lat - a.lat) * radians;
  const lon = (b.lon - a.lon) * radians;
  const angle = Math.sin(lat / 2) ** 2 + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(lon / 2) ** 2;
  return Math.round(3959 * 2 * Math.atan2(Math.sqrt(angle), Math.sqrt(1 - angle)));
}

export function SantaScreen({ place }: { place: Place }) {
  const { feed, error: feedError, now: clock, live: tracking } = useSantaFeed();
  const liveFeed = tracking && feed ? feed : null;
  const live = liveFeed !== null;
  const position = live ? liveFeed.position : null;
  const visited = live ? liveFeed.stops.filter(stop => stop.arrival !== undefined && stop.arrival <= clock) : [];
  const next = live ? liveFeed.stops.find(stop => stop.arrival !== undefined && stop.arrival > clock) : null;
  const lastStop = live ? lastVisitedStop(liveFeed, clock) : null;
  const updated = live ? new Date(liveFeed.observedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : null;
  const waitingMessage = feedError ? 'Live tracking is temporarily unavailable. Please check back shortly.'
    : feed?.phase === 'complete' ? 'Santa’s journey is complete for this year.'
      : 'Waiting for the first live update from Santa Tracker.';

  return <div className="screen santa-screen">
    <div className="santa-shell">
      <header className="santa-hero">
        <div className="santa-hero-decor" aria-hidden="true"><ChristmasGarland /><ChristmasTree night={false} /></div>
        <div className="santa-hero-copy">
          <div className="santa-hero-eyebrow"><span>CHRISTMAS EVE / SKY PEEK</span><span className={`santa-status${live ? ' live' : ''}`}><i />{live ? 'LIVE TRACKING' : 'AWAITING UPDATE'}</span></div>
          <h1>Santa Tracker</h1>
          <p>Follow Santa’s latest reported position and stops around the world.</p>
        </div>
      </header>
      <div className={`santa-notice${live ? ' live' : ''}`} role="status">
        {live ? <><Radio size={18} aria-hidden /><span>Position from Google Santa Tracker · updated {updated}. The map refreshes about once a minute.</span></>
          : <><Sparkles size={18} aria-hidden /><span>{waitingMessage}</span></>}
      </div>

      <div className="santa-grid">
        <section id="santa-map" className="santa-map-card" aria-label="Santa journey map">
          <div className="santa-map-heading"><div><span>LATEST REPORTED POSITION</span><strong>{live ? 'Santa is on the move' : 'The journey will appear here'}</strong></div><span className="santa-map-mode">{live ? 'LIVE' : 'WAITING'}</span></div>
          <SantaMap position={position} stops={visited} />
          <div className="santa-map-foot"><span><i />{live ? 'Following the latest position from Google' : 'Waiting for tracking data'}</span><span>Drag the map to explore</span></div>
        </section>

        <aside className="santa-sidebar" aria-label="Journey details">
          <section className="santa-position-card">
            <div className="santa-card-label"><MapPin size={17} aria-hidden />{live ? 'WHERE SANTA IS NOW' : 'TRACKING STATUS'}</div>
            <div className="santa-position-name">{live ? 'On the journey' : feed?.phase === 'complete' ? 'Journey complete' : 'Awaiting update'}</div>
            <p>{position ? `${position.lat.toFixed(2)}°, ${position.lon.toFixed(2)}° · latest reported coordinates${lastStop ? ` · last stop ${lastStop.city}` : ''}` : 'Santa’s latest reported position will appear here.'}</p>
            <div className="santa-next"><span>NEXT STOP</span><strong>{next ? `${next.city}${next.region ? `, ${next.region}` : ''}` : 'Waiting for the next route update'}</strong></div>
          </section>
          <div className="santa-facts">
            <div><span>DISTANCE FROM {place.name.toUpperCase()}</span><strong>{position ? `${milesBetween(position, place).toLocaleString()} mi` : '—'}</strong><small>{position ? 'Straight line distance' : 'Available during tracking'}</small></div>
            <div><span>PRESENTS DELIVERED</span><strong>{live && liveFeed.presentsDelivered !== null ? liveFeed.presentsDelivered.toLocaleString() : '—'}</strong><small>When supplied by Google</small></div>
          </div>
          <section className="santa-stops"><div className="santa-card-label"><Gift size={17} aria-hidden />ROUTE STOPS</div>
            {!live || !liveFeed.stops.length ? <p>City stops will appear when Google reports them.</p> :
              <ol>{liveFeed.stops.slice(-6).map((stop, index) =>
                <li key={`${stop.city}-${index}`}><span className="santa-stop-dot" /><span><strong>{stop.city}</strong><small>{stop.region ?? 'On the route'}</small></span><em>{stop.arrival !== undefined && stop.arrival <= clock ? 'Visited' : 'Upcoming'}</em></li>)}</ol>}
          </section>
        </aside>
      </div>
      <footer className="santa-footer">Live data, when available, comes from Google’s unofficial Santa Tracker feed. SkyPeek does not control its availability. <a href="https://santatracker.google.com/" target="_blank" rel="noreferrer">Visit Google Santa Tracker</a>.</footer>
    </div>
  </div>;
}
