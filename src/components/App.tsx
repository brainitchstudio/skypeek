'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { Switcher } from './Switcher';
import { MobileNav } from './MobileNav';
import { LocationWelcome, TOUR_STEPS, WelcomeTour, WhatsNew } from './Onboarding';
import { routeAlert } from '@/lib/alerts';
import { APP_VERSION, compareVersions, RELEASES, unseenReleases } from '@/lib/releases';
import { hasChosenLocation, hasCompletedTour, markLocationChosen, markTourComplete, VERSION_KEY } from '@/lib/onboardingState';
import { parseScene, pickScene, type Scene } from '@/lib/betaScene';
import { SettingsProvider, useSettings, type Screen } from '@/lib/settings';
import { TelemetryProvider, useTelemetry } from '@/lib/telemetry';
import { isSantaTrackerOpen } from '@/lib/santaTracker';
import { isChristmasSeason } from '@/lib/christmasMode';
import { saveSettings } from '@/lib/settingsPersistence';
import type { Place } from '@/lib/types';
import { useAlertDelivery, useWeather } from '@/lib/useWeather';
import { useForecastChanges } from '@/lib/forecastChanges';
import { AlertDetailScreen, AlertsScreen } from '@/screens/Alerts';
import { DaysScreen } from '@/screens/Days';
import { HourlyScreen } from '@/screens/Hourly';
import { GuideScreen } from '@/screens/Guide';
import { SettingsScreen } from '@/screens/Settings';
import { SantaScreen } from '@/screens/Santa';
import { TodayScreen } from '@/screens/Today';
import { LocationProvider, useLocation } from './LocationPicker';

// MapLibre is about 1 MB, so only the Radar screen loads it.
const RadarScreen = dynamic(() => import('@/screens/Radar').then(m => m.RadarScreen), { ssr: false });
const SCENE_KEY = 'sky-peek-onboarding-scene';

function Shell() {
  const { s, set } = useSettings();
  const { enabled: telemetryEnabled, ready: telemetryReady, track } = useTelemetry();
  const { place, error: gpsError } = useLocation();
  const weather = useWeather(place, s);
  const forecastChange = useForecastChanges(place, weather.forecast, weather.updatedAt, s.showForecastChanges);
  useAlertDelivery(weather.alerts, s);
  const [hour, setHour] = useState<number | null>(null);
  const [intro, setIntro] = useState<'location' | 'tour' | 'release' | null>(null);
  const [tourStep, setTourStep] = useState(0);
  const [lastSeenVersion, setLastSeenVersion] = useState<string | null>(null);
  const [scene, setScene] = useState<Scene>({ time: 'afternoon', weather: 'clear' });
  const [clockNow, setClockNow] = useState(() => new Date());
  const santaOpen = isSantaTrackerOpen(clockNow);

  useEffect(() => {
    if (telemetryReady && telemetryEnabled) track({ name: 'app_opened', detail: '' });
  }, [telemetryReady, telemetryEnabled, track]);

  useEffect(() => {
    if (telemetryReady && telemetryEnabled) track({ name: 'screen_viewed', detail: s.screen });
  }, [telemetryReady, telemetryEnabled, s.screen, track]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!santaOpen && s.screen === 'santa') set({ screen: 'today' });
  }, [santaOpen, s.screen, set]);

  useEffect(() => {
    let savedScene: string | null = null;
    try { savedScene = sessionStorage.getItem(SCENE_KEY); } catch { /* storage may be disabled */ }
    const [savedTime, savedWeather] = savedScene?.split('.') ?? [];
    const chosenScene = parseScene(savedTime, savedWeather) ?? pickScene();
    try { sessionStorage.setItem(SCENE_KEY, `${chosenScene.time}.${chosenScene.weather}`); } catch { /* storage may be disabled */ }
    setScene(chosenScene);

    let seen: string | null = null;
    let tourComplete = false;
    let locationChosen = false;
    try {
      seen = localStorage.getItem(VERSION_KEY);
      tourComplete = hasCompletedTour(localStorage);
      locationChosen = hasChosenLocation(localStorage);
    } catch { /* start onboarding if storage is unavailable */ }
    setLastSeenVersion(seen);
    if (!tourComplete) setIntro(locationChosen || s.places.length === 1 ? 'tour' : 'location');
    else if (!seen || compareVersions(APP_VERSION, seen) > 0) setIntro('release');
  }, []);

  const [direction, setDirection] = useState(1);
  const nav = (screen: Screen, extra?: Partial<typeof s>) => {
    if (screen === 'santa' && !santaOpen) return;
    const order: Screen[] = ['today', 'hourly', 'days', 'radar', 'alerts', 'alertDetail', 'santa', 'guide', 'settings'];
    if (screen !== s.screen) setDirection(order.indexOf(screen) >= order.indexOf(s.screen) ? 1 : -1);
    set({ screen, ...extra });
  };
  const rememberVersion = () => {
    try { localStorage.setItem(VERSION_KEY, APP_VERSION); } catch { /* private browsing may block storage */ }
    setLastSeenVersion(APP_VERSION);
  };
  const finishTour = (outcome: 'completed' | 'skipped') => {
    track({ name: 'tour_finished', detail: outcome });
    try { markTourComplete(localStorage); } catch { /* private browsing may block storage */ }
    rememberVersion();
    setIntro(null);
    nav('today');
  };
  const moveTour = (next: number) => {
    if (next >= TOUR_STEPS.length) { finishTour('completed'); return; }
    setTourStep(next);
    nav(TOUR_STEPS[next].screen);
  };
  const startTour = () => { setTourStep(0); nav('today'); setIntro('tour'); };
  const chooseFirstPlace = (chosen: Place) => {
    const next = { ...s, places: [chosen], defaultPlace: chosen.id, viewingPlace: chosen.id, gps: false, screen: 'today' as const };
    try {
      saveSettings(localStorage, next);
      markLocationChosen(localStorage);
    } catch { /* the app still works for this visit if storage is unavailable */ }
    set(next);
    setTourStep(0);
    setIntro('tour');
  };
  const closeRelease = () => { rememberVersion(); setIntro(null); };
  const banner = s.delivery[0] ? weather.alerts.find(a => routeAlert(a.level, a.title, s) !== 'off') : undefined;
  const common = { weather, place, nav };

  const visibleScreen = s.screen === 'santa' && !santaOpen ? 'today' : s.screen;
  const showBrand = ['today', 'hourly', 'days'].includes(visibleScreen);
  const christmasAmbient = s.christmasMode && isChristmasSeason(clockNow) && visibleScreen !== 'today' && visibleScreen !== 'radar';

  return (
    <main className={`app${showBrand ? ' app-branded' : ''}${visibleScreen === 'today' ? ' app-today' : ''}${christmasAmbient ? ' app-christmas-ambient' : ''}`} data-direction={direction}>
      {showBrand && <header className="app-brand" aria-label="SkyPeek">
        <span aria-hidden="true">SkyPeek</span>
      </header>}
      {visibleScreen === 'today' && <TodayScreen {...common} banner={banner} onHour={i => { setHour(i); nav('hourly'); }} />}
      {visibleScreen === 'hourly' && <HourlyScreen weather={weather} selected={hour} onSelect={setHour} place={place} forecastChange={forecastChange} />}
      {visibleScreen === 'days' && <DaysScreen weather={weather} nav={nav} place={place} forecastChange={forecastChange} />}
      {visibleScreen === 'radar' && <RadarScreen {...common} />}
      {visibleScreen === 'alerts' && <AlertsScreen {...common} />}
      {visibleScreen === 'alertDetail' && <AlertDetailScreen {...common} />}
      {visibleScreen === 'santa' && <SantaScreen place={place} />}
      {visibleScreen === 'guide' && <GuideScreen {...common} />}
      {visibleScreen === 'settings' && <SettingsScreen {...common} gpsError={gpsError} onReplayTour={startTour} onShowWhatsNew={() => setIntro('release')} />}
      <div className="switcher-wrap">
        <Switcher
          active={visibleScreen === 'alertDetail' ? 'alerts' : visibleScreen}
          badge={weather.alerts.length > 0}
          santaOpen={santaOpen}
          place={place}
          onSelect={k => { if (k === 'settings') nav(k, { setTab: 'general' }); else nav(k); }}
        />
      </div>
      <MobileNav
        active={visibleScreen}
        badge={weather.alerts.length > 0}
        santaOpen={santaOpen}
        place={place}
        onSelect={k => { if (k === 'settings') nav(k, { setTab: 'general' }); else nav(k); }}
      />
      {intro === 'location' && <LocationWelcome scene={scene} onChoose={chooseFirstPlace} />}
      {intro === 'tour' && <WelcomeTour scene={scene} step={tourStep} onBack={() => moveTour(tourStep - 1)} onNext={() => moveTour(tourStep + 1)} onSkip={() => finishTour('skipped')} />}
      {intro === 'release' && <WhatsNew scene={scene} releases={unseenReleases(lastSeenVersion).length ? unseenReleases(lastSeenVersion) : RELEASES.slice(0, 1)} onClose={closeRelease} />}
    </main>
  );
}

export default function App() {
  return <TelemetryProvider><SettingsProvider><LocationProvider><Shell /></LocationProvider></SettingsProvider></TelemetryProvider>;
}
