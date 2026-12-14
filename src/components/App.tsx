'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { featureFromURL, type Feature } from './Explore';
import { Switcher } from './Switcher';
import { MobileNav } from './MobileNav';
import { LocationWelcome, TOUR_STEPS, WelcomeTour, WhatsNew } from './Onboarding';
import { routeAlert } from '@/lib/alerts';
import { APP_VERSION, compareVersions, RELEASES, unseenReleases } from '@/lib/releases';
import { readWelcomeCookie, rememberWelcome, hasChosenLocation, hasCompletedTour, markLocationChosen, markTourComplete, VERSION_KEY } from '@/lib/onboardingState';
import { BETA_SCENE_COOKIE, parseScene, pickScene, type Scene } from '@/lib/betaScene';
import { DEFAULTS, SettingsProvider, useSettings, type Screen } from '@/lib/settings';
import { isSantaTrackerOpen } from '@/lib/santaTracker';
import { saveSettings } from '@/lib/settingsPersistence';
import type { Place } from '@/lib/types';
import { useAlertDelivery, useWeather } from '@/lib/useWeather';
import { useForecastChanges } from '@/lib/forecastChanges';
import { AlertDetailScreen, AlertsScreen } from '@/screens/Alerts';
import { DaysScreen, type LookView } from '@/screens/Days';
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
  const { place, error: gpsError } = useLocation();
  const weather = useWeather(place, s);
  const forecastChange = useForecastChanges(place, weather.forecast, weather.updatedAt, s.showForecastChanges);
  useAlertDelivery(weather.alerts, s);
  const [selection, selectHour] = useState<{place: string; start: string} | null>(null);
  const hour = selection?.place === place.id ? weather.forecast?.hours.findIndex(h => h.start === selection.start) ?? -1 : -1;
  const setHour = (i: number) => {
    const start = weather.forecast?.hours[i]?.start;
    selectHour(start ? { place: place.id, start } : null);
  };
  const [setupChecked, setSetupChecked] = useState(false);
  const [intro, setIntro] = useState<'location' | 'tour' | 'release' | null>(null);
  const [preview, setPreview] = useState(false);
  const [resume, setResume] = useState(false);
  const [replay, setReplay] = useState(false);
  useEffect(() => {
    if (replay && !intro && s.screen === 'settings') {
      document.getElementById('replay-tour')?.focus();
      setReplay(false);
    }
  }, [replay, intro, s.screen]);
  const [limited, setLimited] = useState(false);
  const [look, setLook] = useState<LookView>({ tab: 'weekend' });
  useEffect(() => {
    selectHour(null);
    setLook(previous => ({ tab: previous.tab }));
  }, [place.id]);
  const [tourStep, setTourStep] = useState(0);
  const [lastSeenVersion, setLastSeenVersion] = useState<string | null>(null);
  const [scene, setScene] = useState<Scene>({ time: 'afternoon', weather: 'clear' });
  const [santaOpen, setSantaOpen] = useState(() => isSantaTrackerOpen());

  useEffect(() => {
    const refresh = () => setSantaOpen(isSantaTrackerOpen());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!santaOpen && s.screen === 'santa') set({ screen: 'today' });
  }, [santaOpen, s.screen, set]);

  useEffect(() => {
    setSetupChecked(true);
    let cookies = '';
    try { cookies = document.cookie; } catch { /* cookies blocked */ }
    const backup = readWelcomeCookie(cookies);
    const sceneCookie = cookies.split('; ').find(cookie => cookie.startsWith(`${BETA_SCENE_COOKIE}=`))?.split('=')[1];
    const [cookieTime, cookieWeather] = sceneCookie?.split('.') ?? [];
    let savedScene: string | null = null;
    try { savedScene = sessionStorage.getItem(SCENE_KEY); } catch { /* storage may be disabled */ }
    const [savedTime, savedWeather] = savedScene?.split('.') ?? [];
    const chosenScene = parseScene(cookieTime, cookieWeather) ?? parseScene(savedTime, savedWeather) ?? pickScene();
    try { sessionStorage.setItem(SCENE_KEY, `${chosenScene.time}.${chosenScene.weather}`); } catch { /* storage may be disabled */ }
    setScene(chosenScene);

    let seen = /^\d+\.\d+\.\d+$/.test(backup) ? backup : null;
    const backupComplete = !!seen;
    let tourComplete = backupComplete;
    let locationChosen = backup === 'chosen';
    let writable = true;
    try {
      const localVersion = localStorage.getItem(VERSION_KEY);
      if (localVersion && (!seen || compareVersions(localVersion, seen) > 0)) seen = localVersion;
      tourComplete ||= hasCompletedTour(localStorage);
      locationChosen ||= hasChosenLocation(localStorage);
      localStorage.setItem('sky-peek-write-test', '1');
      writable = localStorage.getItem('sky-peek-write-test') === '1';
      localStorage.removeItem('sky-peek-write-test');
    } catch { writable = false; }
    setLimited(!writable);
    const defaults = !s.gps && s.defaultPlace === DEFAULTS.defaultPlace &&
      s.places.length === DEFAULTS.places.length && s.places.every((p, i) => p.id === DEFAULTS.places[i].id);
    setLastSeenVersion(seen);
    if (tourComplete) {
      if (seen && compareVersions(APP_VERSION, seen) > 0) setIntro('release');
      if (defaults && !locationChosen && (backupComplete || backup === 'preview' || !writable)) setPreview(true);
    } else if (!defaults || locationChosen) {
      setResume(true);
      if (defaults) setPreview(true);
    } else if (!writable || backup === 'preview') setPreview(true);
    else setIntro('location');
  }, []);

  const previousPlace = useRef(place.id);
  useEffect(() => {
    if (previousPlace.current !== place.id && s.screen === 'alertDetail') set({ screen: 'alerts', alertId: null });
    previousPlace.current = place.id;
  }, [place.id, s.screen, set]);

  const [radarAlert, setRadarAlert] = useState<string | null>(null);
  // Keep browser navigation scoped to a detail visit, without adding a history
  // entry for every screen change or forecast refresh.
  useEffect(() => {
    const restore = (event: PopStateEvent) => {
      const entry = event.state?.skyPeek;
      if (!entry || intro) return;
      if (entry.place !== place.id) { set({ screen: 'alerts', alertId: null }); return; }
      setRadarAlert(entry.radarAlert ?? null);
      set({ screen: entry.screen, alertId: entry.alertId });
      requestAnimationFrame(() => {
        document.querySelector('.app > .screen')?.scrollTo(0, entry.top);
        document.querySelector('.alerts section')?.scrollTo(0, entry.detailTop);
      });
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [place.id, intro, set]);

  const [direction, setDirection] = useState(1);
  const nav = (screen: Screen, extra?: Partial<typeof s>) => {
    if (screen === 'santa' && !santaOpen) return;
    const targetAlert = screen === 'radar' ? extra?.alertId ?? null : null;
    setRadarAlert(targetAlert);
    const destination = { screen, place: place.id, alertId: extra?.alertId ?? s.alertId,
      radarAlert: targetAlert, top: 0, detailTop: 0 };
    if (screen !== s.screen && (screen === 'alertDetail' || targetAlert)) {
      const origin = { screen: s.screen, place: place.id, alertId: s.alertId, radarAlert,
        top: document.querySelector('.app > .screen')?.scrollTop ?? 0,
        detailTop: document.querySelector('.alerts section')?.scrollTop ?? 0 };
      window.history.replaceState({ skyPeek: origin }, '');
      window.history.pushState({ skyPeek: destination }, '');
    } else if (s.screen === 'alertDetail' || radarAlert) {
      window.history.replaceState({ skyPeek: destination }, '');
    }
    const order: Screen[] = ['today', 'hourly', 'days', 'radar', 'alerts', 'alertDetail', 'santa', 'guide', 'settings'];
    if (screen !== s.screen) setDirection(order.indexOf(screen) >= order.indexOf(s.screen) ? 1 : -1);
    set({ screen, ...extra });
  };
  const openFeature = (feature: Feature | 'guide') => {
    if (feature === 'weekend' || feature === 'ten-day') {
      setLook(previous => ({ ...previous, tab: feature }));
      nav('days');
    } else {
      nav(feature === 'spot' ? 'radar' : feature);
    }
  };
  // Keep the requested tool through first-run setup, then consume the link once.
  const [destination, setDestination] = useState(() => featureFromURL());
  useEffect(() => {
    if (!setupChecked || !destination || intro) return;
    openFeature(destination);
    if (destination === 'guide') requestAnimationFrame(() => {
      const local = document.querySelector<HTMLDetailsElement>('#how details');
      if (local) {
        local.open = true;
        local.scrollIntoView();
      }
    });
    setDestination(undefined);
    const url = new URL(window.location.href);
    url.searchParams.delete('view');
    window.history.replaceState(window.history.state, '', url);
  }, [setupChecked, destination, intro]);

  const rememberVersion = () => {
    try { localStorage.setItem(VERSION_KEY, APP_VERSION); } catch { /* private browsing may block storage */ }
    rememberWelcome(APP_VERSION);
    setLastSeenVersion(APP_VERSION);
  };
  const finishTour = () => {
    try { markTourComplete(localStorage); } catch { /* private browsing may block storage */ }
    rememberVersion();
    setResume(false);
    setIntro(null);
    nav(replay ? 'settings' : 'today');
  };
  const moveTour = (next: number) => {
    if (next >= TOUR_STEPS.length) { finishTour(); return; }
    setTourStep(next);
    nav(TOUR_STEPS[next].screen);
  };
  const startTour = (fromSettings = false) => { setReplay(fromSettings); setTourStep(0); nav('today'); setIntro('tour'); };
  const chooseFirstPlace = (chosen: Place) => {
    setPreview(false);
    rememberWelcome('chosen');
    const untouched = s.places.length === DEFAULTS.places.length && s.places.every((p, i) => p.id === DEFAULTS.places[i].id && !p.favorite);
    const places = untouched ? [chosen] : [chosen, ...s.places.filter(p => p.id !== chosen.id)];
    const next = { ...s, places, defaultPlace: chosen.id, viewingPlace: chosen.id, gps: false, screen: 'today' as const };
    try {
      saveSettings(localStorage, next);
      markLocationChosen(localStorage);
    } catch { setLimited(true); }
    set(next);
    setTourStep(0);
    setIntro('tour');
  };
  const closeRelease = () => { rememberVersion(); setIntro(null); };
  const banner = s.delivery[0] ? weather.alerts.find(a => routeAlert(a.level, a.title, s) !== 'off') : undefined;
  const common = { weather, place, nav };

  const visibleScreen = s.screen === 'santa' && !santaOpen ? 'today' : s.screen;
  const previewing = preview && !s.gps && place.id === 'brooklyn';
  const showBrand = ['today', 'hourly', 'days'].includes(visibleScreen);

  return (
    <main className={`app${showBrand ? ' app-branded' : ''}${visibleScreen === 'today' ? ' app-today' : ''}`} data-direction={direction}>
      {showBrand && <header className="app-brand" aria-label="SkyPeek">
        <span aria-hidden="true">SkyPeek</span>
      </header>}
      {visibleScreen === 'today' && <TodayScreen preview={previewing} welcome={<>
        {limited && <div className="live-note">Preferences may only last this visit.</div>}
        {previewing && <button className="welcome-link" onClick={() => setIntro('location')}>Preview location · Choose yours</button>}
        {resume && <button className="welcome-link" onClick={() => startTour()}>Resume tour</button>}
      </>} {...common} banner={banner} onHour={i => { setHour(i); nav('hourly'); }} />}
      {visibleScreen === 'hourly' && <HourlyScreen weather={weather} selected={hour < 0 ? null : hour} onSelect={setHour} />}
      {visibleScreen === 'days' && <DaysScreen look={look} setLook={setLook} weather={weather} nav={nav} place={place} forecastChange={forecastChange} />}
      {visibleScreen === 'radar' && <RadarScreen {...common} initialAlert={radarAlert} />}
      {visibleScreen === 'alerts' && <AlertsScreen {...common} />}
      {visibleScreen === 'alertDetail' && <AlertDetailScreen {...common} />}
      {visibleScreen === 'santa' && <SantaScreen place={place} />}
      {visibleScreen === 'guide' && <GuideScreen {...common} onOpen={openFeature} />}
      {visibleScreen === 'settings' && <SettingsScreen {...common} gpsError={gpsError} onReplayTour={() => startTour(true)} onShowWhatsNew={() => setIntro('release')} />}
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
      {intro === 'location' && <LocationWelcome onPreview={() => { rememberWelcome('preview'); setPreview(true); setIntro(null); }} scene={scene} onChoose={chooseFirstPlace} />}
      {intro === 'tour' && <WelcomeTour scene={scene} step={tourStep} onBack={() => moveTour(tourStep - 1)} onNext={() => moveTour(tourStep + 1)} onSkip={finishTour} />}
      {intro === 'release' && <WhatsNew scene={scene} releases={unseenReleases(lastSeenVersion).length ? unseenReleases(lastSeenVersion) : RELEASES.slice(0, 1)} onClose={closeRelease} />}
    </main>
  );
}

export default function App() {
  return <SettingsProvider><LocationProvider><Shell /></LocationProvider></SettingsProvider>;
}
