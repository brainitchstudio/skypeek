'use client';

import { useEffect, useState } from 'react';
import type { Place } from './types';

export type OutdoorDetails = {
  fetchedAt: string;
  sun: { date: string; sunset: string | null; civilDusk: string | null; goldenStart: string | null; goldenEnd: string | null } | null;
  sky: { at: string; cloud_cover: number | null; weather_code: number | null }[];
  health: { at: string; uv_index: number | null; us_aqi: number | null }[];
};

export function useOutdoorDetails(place: Place, date: string, photo: boolean, health: boolean) {
  const enabled = photo || health;
  const key = `${place.lat.toFixed(4)},${place.lon.toFixed(4)},${date},${photo},${health}`;
  const [result, setResult] = useState<{ key: string; data: OutdoorDetails | null; error: boolean } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ lat: String(place.lat), lon: String(place.lon), date, photo: photo ? '1' : '0', health: health ? '1' : '0' });
    let lastAttempt = 0;
    const load = () => {
      if (document.hidden || Date.now() - lastAttempt < 30 * 60_000) return;
      lastAttempt = Date.now();
      fetch(`/api/outdoor-details?${query}`, { signal: controller.signal }).then(async response => {
        if (!response.ok) throw new Error('Outdoor details unavailable');
        return response.json() as Promise<OutdoorDetails>;
      }).then(data => setResult({ key, data, error: false })).catch(() => {
        if (!controller.signal.aborted) {
          lastAttempt = Date.now() - 28 * 60_000;
          setResult({ key, data: null, error: true });
        }
      });
    };
    load();
    const timer = window.setInterval(load, 30 * 60_000);
    document.addEventListener('visibilitychange', load);
    return () => { controller.abort(); window.clearInterval(timer); document.removeEventListener('visibilitychange', load); };
  }, [key, enabled, date, place.lat, place.lon, photo, health]);
  return result?.key === key ? result : null;
}
