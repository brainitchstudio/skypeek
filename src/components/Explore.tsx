'use client';

import { ArrowRight, ArrowUpRight, ChevronDown, Maximize2, X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { description, ReleaseDate, title, WinterCover } from '@/app/news/skypeek-1-8/feature';
import './explore.css';

const features = [
  ['today', 'Today', 'What should I wear?', 'Compare the current temperature with the day’s high and low. Tap the time under your city to see where a reading came from.', '/explore/release-today.png'],
  ['hourly', 'Hourly', 'Will it snow on the way home?', 'Scan the hours around your commute for snow or a wintry mix. Tap an hour to see its forecast sources.', '/explore/release-snow.png'],
  ['ten-day', '10 Day', 'Which days look dry?', 'Compare daily precipitation chances and temperatures. Select a date for the full forecast.', '/explore/release-days.png'],
  ['weekend', 'Weekend Planner', 'Saturday or Sunday?', 'Compare both days and look for a three-hour stretch outdoors. A second option appears when another window meets the same checks.', '/explore/release-weekend.png'],
  ['radar', 'Radar', 'Which way is the rain moving?', 'Drag the timeline to compare scans. Check the timestamp to tell an observed scan from a forecast frame.', '/onboarding/radar-mobile.jpg'],
  ['spot', 'SpotCheck', 'What’s happening at the park?', 'Go to the latest live radar frame, choose the pin tool and tap a point on the map to check conditions there.', '/onboarding/radar-mobile.jpg'],
  ['alerts', 'Alerts', 'Does this warning cover my area?', 'Read the affected areas, timing and instructions. Choose View on radar to see the warning on the map.', '/onboarding/alerts-mobile.jpg'],
] as const;

export type Feature = typeof features[number][0];
export function featureFromURL() {
  const view = new URLSearchParams(window.location.search).get('view');
  if (view === 'guide') return 'guide' as const;
  return features.find(([id]) => id === view)?.[0];
}

export function Explore({ onOpen, children }: { onOpen?: (view: Feature) => void; children?: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState<Feature>('hourly');
  const [id, label, question, tip, image] = features.find(([key]) => key === selected)!;
  const preview = <span className={id === 'spot' ? 'spot-preview' : undefined}>
    <img loading="lazy" src={image} alt={label + ' sample screen'} />
  </span>;
  const action = <>Open {id === 'spot' ? 'Radar' : label} <ArrowRight size={17} aria-hidden /></>;
  return <div className="explore">
    <header>
      <h1>Explore SkyPeek</h1>
      {!onOpen && <a href="/app">Open app <ArrowUpRight size={17} aria-hidden /></a>}
    </header>
    <nav aria-label="Explore sections">
      <a href="/news">News <ArrowUpRight size={15} aria-hidden /></a>
      {onOpen ? <>
        <button type="button" onClick={() => document.getElementById('features')?.scrollIntoView()}>Features</button>
        <button type="button" onClick={() => document.getElementById('how')?.scrollIntoView()}>How it works</button>
      </> : <>
        <a href="#features">Features</a>
        <a href="#how">How it works</a>
      </>}
    </nav>
    <a className="explore-lead" href="/news/skypeek-1-8">
      <WinterCover />
      <div>
        <ReleaseDate />
        <h2>{title}</h2>
        <p>{description}</p>
        <span>Read the story <ArrowRight size={18} aria-hidden /></span>
      </div>
    </a>
    <section id="features">
      <h2>Forecast tools</h2>
      <div className="explore-tour">
        <select className="explore-select" aria-label="Preview a forecast tool" value={selected} onChange={event => select(event.target.value as Feature)}>
          {features.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <div className="explore-list" role="group" aria-label="Choose a tool to preview">
          {features.map(([key, name]) => <button type="button" key={key} aria-pressed={key === id} onClick={() => select(key)}>
            {name}{key === id && <ArrowRight size={18} aria-hidden />}
          </button>)}
        </div>
        <div className="explore-copy" aria-live="polite">
          <h3>{question}</h3>
          <p>{tip}</p>
          {onOpen ? <button type="button" onClick={() => onOpen(id)}>{action}</button> :
            <a href={`/app?view=${id}`}>{action}</a>}
        </div>
        <figure>
          <button type="button" aria-label={`Enlarge ${label} preview`} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
            {preview}
            <span><Maximize2 size={14} aria-hidden /> Enlarge</span>
          </button>
        </figure>
        <dialog ref={dialog} aria-label={label + ' preview'} className="explore-preview">
          <form method="dialog">
            <strong>{label} example</strong>
            <button type="submit" aria-label="Close preview"><X size={22} aria-hidden /></button>
          </form>
          {preview}
        </dialog>
      </div>
    </section>
    <section id="how">
      <h2>How it works</h2>
      {children ?? <>
        <details><summary>Where does the temperature come from?<ChevronDown aria-hidden /></summary>
          <p>SkyPeek looks for a recent reading from a nearby station. If one isn’t available, it uses a current estimate or falls back to the hourly forecast.</p></details>
        <details><summary>What does 40% precipitation mean?<ChevronDown aria-hidden /></summary>
          <p>There’s a 40% chance of measurable precipitation at your location during the stated period. That percentage doesn’t tell you how long it will last.</p></details>
        <details><summary>Which sources does SkyPeek use?<ChevronDown aria-hidden /></summary>
          <p>The National Weather Service supplies U.S. forecasts and alerts. Open-Meteo fills later days. You can connect OpenWeather, Tomorrow.io or WeatherAPI. SkyPeek checks each value’s age, units and range before selecting a source.</p></details>
        <details><summary>Which radar frames are predictions?<ChevronDown aria-hidden /></summary>
          <p>Look for the latest observed scan. NOAA’s HRRR model predicts where precipitation might appear in later frames. Check the time on each frame as you move through the timeline.</p></details>
        <a className="explore-local" href="/app?view=guide">See the sources for your location <ArrowRight size={17} aria-hidden /></a>
      </>}
    </section>
  </div>;
}
