import { Pending } from './shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CurrentSource } from './Today';
import { DockCheck } from './RadarDock';
import type { NowConditions } from '@/weather/service';

const reading: NowConditions = {
  kind: 'observation', at: Date.UTC(2026, 11, 14, 14), stationId: 'KORD',
  condition: 'Cloudy', tempF: 30, windMph: null, windDeg: null, windVariable: false, sources: ['nws'],
};

describe('Today source disclosure', () => {
  it('keeps the time visible and omits unknown distance', () => {
    const html = renderToStaticMarkup(<CurrentSource current={reading} tz="UTC" units="F" />);
    expect(html).toContain('<summary>Observed at 2');
    expect(html).toContain('Station KORD');
    expect(html).not.toContain('away');
  });

  it.each([['C', '10 km'], ['F', '6 mi']] as const)('uses the selected units for %s', (units, expected) => {
    const html = renderToStaticMarkup(<CurrentSource current={{ ...reading, distanceKm: 10 }} tz="UTC" units={units} />);
    expect(html).toContain(expected + ' away');
  });

  it('avoids an empty disclosure without station or provider information', () => {
    const html = renderToStaticMarkup(<CurrentSource current={{ ...reading, stationId: undefined, sources: [] }} tz="UTC" units="F" />);
    expect(html).not.toMatch(/details|undefined/);
    expect(html).toContain('Observed');
  });
});

it.each([true, false])('matches the visible layer state to aria-pressed when checked is %s', checked => {
  const html = renderToStaticMarkup(<DockCheck label="Wind" checked={checked} onToggle={() => {}} />);
  expect(html).toContain(`aria-pressed="${checked}"`);
  expect(html).toContain(checked ? '>On<' : '>Off<');
});

it('labels forecast fallback without suggesting a live reading', () => {
  const html = renderToStaticMarkup(<CurrentSource current={null} tz="UTC" units="F" />);
  expect(html).toContain('Forecast for this hour');
});

describe('Forecast availability', () => {
  it('offers a retry when loading finishes without data or an error', () => {
    const html = renderToStaticMarkup(<Pending weather={{ loading: false, error: null, refresh: () => {} }} />);
    expect(html).toContain('Try again');
    expect(html).toContain('No forecast');
    expect(html).not.toContain('Loading');
  });

  it('shows progress instead of another retry during a request', () => {
    const html = renderToStaticMarkup(<Pending weather={{ loading: true, error: 'Offline', refresh: () => {} }} />);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('Try again');
  });
});
