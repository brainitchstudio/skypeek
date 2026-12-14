'use client';

import { useEffect, useState } from 'react';
import { searchPlaces } from '@/api/weather';
import type { Place } from './types';

export type PlaceSearch = { results: Place[]; status: 'idle' | 'searching' | 'done' | 'failed' };

const IDLE: PlaceSearch = { results: [], status: 'idle' };

/** Debounced city and ZIP lookup. Queries under two characters stay idle. */
export function usePlaceSearch(query: string): PlaceSearch & { retry: () => void } {
  const [attempt, retry] = useState(0);
  const [state, setState] = useState({ ...IDLE, query: '' });
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setState({ ...IDLE, query: '' }); return; }
    let stale = false;
    setState({ query: q, results: [], status: 'searching' });
    const t = setTimeout(() => {
      searchPlaces(q)
        .then(results => { if (!stale) setState({ query: q, results, status: 'done' }); })
        .catch(() => { if (!stale) setState({ query: q, results: [], status: 'failed' }); });
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [query, attempt]);
  const current = state.query === query.trim() ? state : IDLE;
  return { ...current, retry: () => retry(n => n + 1) };
}
