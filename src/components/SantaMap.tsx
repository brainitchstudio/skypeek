import { useEffect, useRef, useState } from 'react';
import type { FeatureCollection, LineString, Point } from 'geojson';
import type { GeoJSONSource, Map as MapLibreMap, Marker, StyleSpecification } from 'maplibre-gl';
import type { SantaPoint, SantaStop } from '@/lib/santaTracker';

const STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap contributors · OpenFreeMap · OpenMapTiles' },
    'santa-route': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    'santa-stops': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
  },
  layers: [
    { id: 'santa-land', type: 'background', paint: { 'background-color': '#23444b' } },
    { id: 'santa-water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', paint: { 'fill-color': '#102b3b' } },
    { id: 'santa-boundaries', type: 'line', source: 'openmaptiles', 'source-layer': 'boundary', filter: ['==', ['get', 'admin_level'], 2], paint: { 'line-color': '#9fb8aa', 'line-opacity': .24, 'line-width': .8 } },
    { id: 'santa-place-labels', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', filter: ['match', ['get', 'class'], ['city', 'town'], true, false],
      layout: { 'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8 },
      paint: { 'text-color': '#dbe9de', 'text-halo-color': '#1d3942', 'text-halo-width': 1.2 } },
    { id: 'santa-route-line', type: 'line', source: 'santa-route', paint: { 'line-color': '#f5d590', 'line-width': 2.5, 'line-dasharray': [2, 2], 'line-opacity': .82 } },
    { id: 'santa-stop-dots', type: 'circle', source: 'santa-stops', paint: { 'circle-radius': 4, 'circle-color': '#f6d893', 'circle-stroke-color': '#17343c', 'circle-stroke-width': 1.5 } },
  ],
};

function routeFeatures(stops: SantaStop[]): FeatureCollection<LineString> {
  return { type: 'FeatureCollection', features: stops.length < 2 ? [] : [{ type: 'Feature', properties: {}, geometry: {
    type: 'LineString', coordinates: stops.map(stop => [stop.lon, stop.lat]),
  } }] };
}

function stopFeatures(stops: SantaStop[]): FeatureCollection<Point> {
  return { type: 'FeatureCollection', features: stops.map(stop => ({ type: 'Feature', properties: { city: stop.city }, geometry: {
    type: 'Point', coordinates: [stop.lon, stop.lat],
  } })) };
}

export function SantaMap({ position, stops }: { position: SantaPoint | null; stops: SantaStop[] }) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const latest = useRef({ position, stops });
  latest.current = { position, stops };
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import('maplibre-gl').then(gl => {
      if (cancelled || !element.current) return;
      gl.setWorkerUrl(`${location.origin}/maplibre-gl-worker.js`);
      const initialPosition = latest.current.position;
      const instance = new gl.Map({ container: element.current, style: STYLE,
        center: initialPosition ? [initialPosition.lon, initialPosition.lat] : [0, 20],
        zoom: initialPosition ? 2 : 1, minZoom: 0, maxZoom: 7, scrollZoom: false, renderWorldCopies: false, attributionControl: false });
      map.current = instance;
      instance.addControl(new gl.AttributionControl({ compact: true }), 'bottom-left');
      const pin = document.createElement('div');
      pin.className = 'santa-map-pin';
      pin.textContent = '🎅';
      pin.setAttribute('aria-hidden', 'true');
      if (!initialPosition) pin.style.display = 'none';
      marker.current = new gl.Marker({ element: pin, anchor: 'center' })
        .setLngLat(initialPosition ? [initialPosition.lon, initialPosition.lat] : [0, 20]).addTo(instance);
      instance.on('load', () => {
        (instance.getSource('santa-route') as GeoJSONSource).setData(routeFeatures(latest.current.stops));
        (instance.getSource('santa-stops') as GeoJSONSource).setData(stopFeatures(latest.current.stops));
        const currentPosition = latest.current.position;
        if (marker.current) marker.current.getElement().style.display = currentPosition ? 'grid' : 'none';
        if (currentPosition) {
          marker.current?.setLngLat([currentPosition.lon, currentPosition.lat]);
          instance.jumpTo({ center: [currentPosition.lon, currentPosition.lat], zoom: 2 });
        }
      });
    }).catch(() => { if (!cancelled) setUnavailable(true); });
    return () => { cancelled = true; marker.current?.remove(); marker.current = null; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance?.isStyleLoaded()) return;
    (instance.getSource('santa-route') as GeoJSONSource).setData(routeFeatures(stops));
    (instance.getSource('santa-stops') as GeoJSONSource).setData(stopFeatures(stops));
    if (marker.current) marker.current.getElement().style.display = position ? 'grid' : 'none';
    if (position) {
      marker.current?.setLngLat([position.lon, position.lat]);
      instance.easeTo({ center: [position.lon, position.lat], zoom: 2, duration: 750 });
    }
  }, [position?.lat, position?.lon, stops]);

  return <div className="santa-map-wrap">
    <div ref={element} className="santa-map" role="img" aria-label="Map of Santa's journey" />
    {unavailable && <div className="santa-map-fallback">The map could not load. Journey details are still available beside it.</div>}
    <div className="santa-map-controls">
      {position && <button type="button" onClick={() => map.current?.easeTo({ center: [position.lon, position.lat], zoom: 2, duration: 600 })}>Find Santa</button>}
      <button type="button" onClick={() => map.current?.easeTo({ center: [0, 12], zoom: .55, duration: 600 })}>World view</button>
    </div>
  </div>;
}
