import { Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { findSaved } from '@/lib/places';
import { usePlaceSearch } from '@/lib/usePlaceSearch';
import type { Place } from '@/lib/types';

type Props = {
  places: Place[];
  viewOnSave?: boolean;
  onChoose: (place: Place, saved: boolean) => void;
};

export function PlaceSearch({ places, viewOnSave, onChoose }: Props) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const { results, status, retry } = usePlaceSearch(query);
  const clear = () => {
    setQuery('');
    input.current?.focus();
  };
  const matches = results.slice(0, 6);
  const searching = query.trim().length >= 2;
  const prompt = viewOnSave ? 'Find a city or ZIP code' : 'Add a city or ZIP code';
  return <div className="place-search" onKeyDown={e => {
    if (e.key === 'Escape' && query && !e.nativeEvent.isComposing) {
      e.preventDefault();
      clear();
    }
  }}>
    <div className="place-field">
      <Search size={18} aria-hidden />
      <input ref={input} aria-label={prompt} placeholder={prompt} autoComplete="off" value={query}
        onChange={e => setQuery(e.target.value)} />
      {query && <button type="button" aria-label="Clear search" onClick={clear}><X size={18} /></button>}
    </div>
    <div role="status">
      {searching && (status === 'searching' || status === 'idle') && 'Searching…'}
      {searching && status === 'failed' && <>Search unavailable. <button type="button" className="link" onClick={() => { input.current?.focus(); retry(); }}>Try again</button></>}
      {searching && status === 'done' && !results.length && 'No matches. Try another city or ZIP code.'}
    </div>
    {searching && matches.map(p => {
      const saved = findSaved(places, p);
      return <button type="button" key={p.id} className="place-match" onClick={() => {
        clear();
        onChoose(saved ?? p, !!saved);
      }}>
        <span><strong>{p.name}</strong><small>{p.region}{saved && ' · Saved'}</small></span>
        <b>{saved ? 'View' : viewOnSave ? 'Save and view' : 'Save'}</b>
      </button>;
    })}
  </div>;
}
