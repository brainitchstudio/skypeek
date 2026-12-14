import { describe, expect, it } from 'vitest';
import { removeSaved, restoreSaved, orderPlaces, savePlace, toggleFavorite } from './places';
import type { Place } from './types';

const place = (id: string, o: Partial<Place> = {}): Place => ({ id, name: id, region: '', lat: id.charCodeAt(0), lon: 1, ...o });

describe('places', () => {
  it('lists favorites first and keeps saved order otherwise', () => {
    const list = [place('a'), place('b', { favorite: true }), place('c'), place('d', { favorite: true })];
    expect(orderPlaces(list).map(p => p.id)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('does not save the same place twice, even under a different id', () => {
    const list = [place('a')];
    expect(savePlace(list, place('a'))).toBe(list);
    expect(savePlace(list, { ...place('a'), id: 'other' })).toBe(list);
    expect(savePlace(list, place('b'))).toHaveLength(2);
  });

  it('starring an unsaved place saves it as a favorite', () => {
    const [p] = toggleFavorite([], place('a'));
    expect(p.favorite).toBe(true);
  });

  it('unstarring keeps the place saved', () => {
    const list = toggleFavorite([place('a', { favorite: true })], place('a'));
    expect(list).toHaveLength(1);
    expect(list[0].favorite).toBe(false);
  });
});

describe('removing saved places', () => {
  const favorite = place('b', { favorite: true });
  const state = { places: [place('a'), favorite, place('c')], defaultPlace: 'a', viewingPlace: 'b' };

  it('protects the main place and keeps an unrelated selection', () => {
    expect(removeSaved(state, 'a')).toEqual({});
    expect(removeSaved(state, 'c').viewingPlace).toBe('b');
  });

  it('falls back to main and restores the previous selection, order and favorite on undo', () => {
    const removed = { ...state, ...removeSaved(state, 'b') };
    expect(removed.viewingPlace).toBeNull();
    expect({ ...removed, ...restoreSaved(removed, favorite, 1, true) }).toEqual(state);
  });

  it('respects a later selection and avoids duplicates if saved again', () => {
    const restored = restoreSaved({ ...state, viewingPlace: 'c' }, favorite, 1, true);
    expect(restored.places).toEqual(state.places);
    expect(restored.viewingPlace).toBe('c');
  });
});
