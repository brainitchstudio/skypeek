'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { APP_VERSION } from './releases';
import { TELEMETRY_CONSENT_KEY, validEvent, type SubmittedEvent, type TelemetryEvent } from './telemetrySchema';

type TelemetryContext = { enabled: boolean; ready: boolean; setEnabled: (value: boolean) => void; track: (event: TelemetryEvent) => void };
const Context = createContext<TelemetryContext | null>(null);
const disabledTelemetry: TelemetryContext = { enabled: false, ready: true, setEnabled: () => {}, track: () => {} };
const id = () => crypto.randomUUID().replaceAll('-', '');

export function TelemetryProvider({ children }: { children: ReactNode }) {
  const [enabled, updateEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const active = useRef(false);
  const session = useRef<string | null>(null);
  const queue = useRef<SubmittedEvent[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!active.current || !session.current || !queue.current.length) return;
    const events = queue.current.splice(0, 20);
    void fetch('/api/usage', {
      method: 'POST', credentials: 'same-origin', keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session: session.current, version: APP_VERSION, events }),
    }).catch(() => { /* Telemetry never blocks weather or navigation. */ });
    if (queue.current.length) timer.current = setTimeout(flush, 1000);
  }, []);

  const setEnabled = useCallback((value: boolean) => {
    try { localStorage.setItem(TELEMETRY_CONSENT_KEY, value ? 'yes' : 'no'); } catch { /* This visit only. */ }
    active.current = value;
    if (value) session.current ??= id();
    else {
      session.current = null;
      queue.current = [];
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    }
    updateEnabled(value);
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(TELEMETRY_CONSENT_KEY) === 'yes') {
        active.current = true;
        session.current = id();
        updateEnabled(true);
      }
    } catch { /* Consent defaults off. */ }
    setReady(true);
    const onPageHide = () => flush();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [flush]);

  const track = useCallback((event: TelemetryEvent) => {
    if (!active.current || !validEvent(event.name, event.detail)) return;
    queue.current.push({ ...event, id: id() });
    if (queue.current.length >= 20) flush();
    else if (!timer.current) timer.current = setTimeout(flush, 4000);
  }, [flush]);

  return <Context.Provider value={{ enabled, ready, setEnabled, track }}>{children}</Context.Provider>;
}

export function useTelemetry() {
  return useContext(Context) ?? disabledTelemetry;
}
