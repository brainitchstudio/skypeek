import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { StaleNote, type ScreenProps } from './shared';
import { Label } from '@/components/ui';
import { useSettings } from '@/lib/settings';
import type { WeatherAlert } from '@/lib/types';

function useCurrent(alerts: WeatherAlert[], detail = false) {
  const { s, set } = useSettings();
  const cur = alerts.find(a => a.id === s.alertId) ?? (detail ? undefined : alerts[0]);
  return { cur, select: (id: string) => set({ alertId: id }) };
}

/** "Nothing active", "we can't tell" and "not covered here" must never look alike. */
function Empty({ place, weather }: Pick<ScreenProps, 'place' | 'weather'>) {
  const { status } = weather.alertFeed;
  const [h, p] = status === 'fresh' ? ['No active alerts', `The National Weather Service has nothing active for ${place.name}.`]
    : status === 'stale' ? ['Alert status is out of date', `SkyPeek can’t reach the National Weather Service, so there may be alerts for ${place.name} that aren’t shown.`]
    : status === 'unsupported' ? ['Alerts aren’t available here', `National Weather Service alerts cover the US. SkyPeek has no alert source for ${place.name}.`]
    : !weather.loading ? ['Couldn’t verify alerts', `Current alert information is unavailable for ${place.name}.`]
    : ['Checking for alerts', `Waiting on the National Weather Service for ${place.name}.`];
  return (
    <div className="alert-empty">
      <div className="h">{h}</div>
      <div className="p">{p}</div>
      {status === 'unknown' || status === 'stale'
        ? <button type="button" className="link" disabled={weather.loading} onClick={weather.refresh}>{weather.loading ? 'Checking…' : 'Try again'}</button>
        : <StaleNote weather={weather} />}
    </div>
  );
}

const paragraphs = (t: string) => <div className="body">{t}</div>;

function AlertTimeline({ alert }: { alert: WeatherAlert }) {
  const { timeline, color } = alert;
  return <div className="timeline">
    <div className="track">
      <div style={{ background: color, left: timeline.left, width: timeline.width }} />
      <i style={{ left: timeline.now }} />
    </div>
    <div className="ticks">{timeline.ticks.map((t, i) => <div key={i}>{t}</div>)}</div>
  </div>;
}

export function AlertsScreen({ weather, place, nav }: ScreenProps) {
  const { alerts } = weather;
  const { cur, select } = useCurrent(alerts);
  return (
    <div className="screen alerts">
      <aside>
        <div className="row-between">
          <h1 className="title">Alerts</h1>
          <button type="button" className="link quiet" onClick={() => nav('settings', { setTab: 'alerts' })}>Settings</button>
        </div>
        <div className="alert-location">{place.name}</div>
        {!!alerts.length && <StaleNote weather={weather} />}
        <div className="alert-list">
          {alerts.map(a => (
            <button type="button" key={a.id} className={a.id === cur?.id ? 'sel' : ''} aria-current={a.id === cur?.id ? 'true' : undefined} onClick={() => {
              if (window.matchMedia('(max-width: 800px)').matches) nav('alertDetail', { alertId: a.id });
              else select(a.id);
            }}>
              <i style={{ background: a.color }} />
              <div><div className="t">{a.title}</div><div className="w">{a.when}</div></div>
            </button>
          ))}
        </div>
      </aside>
      <section className={cur ? "alert-preview" : undefined}>
        {!cur ? <Empty place={place} weather={weather} /> : <>
          <div className="alert-head">
            <div className="tags">
              <span style={{ background: cur.color, color: cur.fg }}>{cur.level}</span>
              {cur.area && <span className="area">{cur.area}</span>}
            </div>
            <h2>{cur.title}</h2>
            <div className="by">{cur.when} · {cur.sender}</div>
          </div>
          <div className="alert-actions">
            <button type="button" onClick={() => nav('alertDetail', { alertId: cur.id })}>Open full alert <ArrowRight size={16} aria-hidden /></button>
            <button type="button" onClick={() => nav('radar', { alertId: cur.id })}>View on radar <ArrowRight size={16} aria-hidden /></button>
          </div>
          <AlertTimeline alert={cur} />
          {paragraphs(cur.body)}
          {cur.todo.length > 0 && (
            <div className="todo">
              <Label>What to do</Label>
              {cur.todo.map(t => <div key={t}><i />{t}</div>)}
            </div>
          )}

        </>}
      </section>
    </div>
  );
}

export function AlertDetailScreen({ weather, place, nav }: ScreenProps) {
  const { alerts } = weather;
  const { cur } = useCurrent(alerts, true);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!heading.current) return;
    heading.current.closest('.alert-detail')?.scrollTo(0, 0);
    heading.current.focus({ preventScroll: true });
  }, [cur?.id]);
  if (!cur) {
    return (
      <div className="screen scroll detail-empty">
        <button type="button" className="link quiet back" onClick={() => nav('alerts')}><ArrowLeft size={16} aria-hidden /> All alerts</button>
        {weather.alertFeed.status === 'fresh'
          ? <p>This alert is no longer listed for {place.name}.</p>
          : <Empty place={place} weather={weather} />}
      </div>
    );
  }
  return (
    <div className="screen scroll alert-detail">
      <StaleNote weather={weather} />
      <div className="stripe" style={{ background: cur.color }} />
      <div className="top">
        <div className="main">
          <button type="button" className="link quiet back" onClick={() => nav('alerts')}><ArrowLeft size={16} aria-hidden /> All alerts</button>
          <div className="lvl">{cur.level}{cur.area && ` · ${cur.area}`}</div>
          <h1 ref={heading} tabIndex={-1}>{cur.title}</h1>
          <div className="when">{cur.when} · {place.name}</div>
          <button type="button" className="link back" onClick={() => nav('radar', { alertId: cur.id })}>View on radar <ArrowRight size={16} aria-hidden /></button>
          <AlertTimeline alert={cur} />
          {paragraphs(cur.body)}
        </div>
        {cur.todo.length > 0 && (
          <div className="steps">
            <Label>What to do</Label>
            {cur.todo.map(t => <div key={t}>{t}</div>)}
          </div>
        )}
      </div>
      <div className="others">
        <div className="row-between">
          <Label>All active alerts</Label>
          <button type="button" className="link quiet" onClick={() => nav('settings', { setTab: 'alerts' })}>Alert settings</button>
        </div>
        <div className="cards">
          {alerts.map(a => (
            <button type="button" key={a.id} style={{ borderColor: a.id === cur.id ? '#111' : '#e6e6e2' }} aria-current={a.id === cur.id ? "true" : undefined} onClick={() => nav("alertDetail", { alertId: a.id })}>
              <div className="lv"><i style={{ background: a.color }} />{a.level}</div>
              <div className="t">{a.title}</div>
              <div className="w">{a.when}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
