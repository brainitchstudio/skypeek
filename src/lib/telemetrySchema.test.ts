import { describe, expect, it } from 'vitest';
import { parseTelemetryBatch } from './telemetrySchema';

const good = { session: 'a'.repeat(32), version: '1.7.1', events: [{ id: 'b'.repeat(32), name: 'screen_viewed', detail: 'radar' }] };

describe('usage event allowlist', () => {
  it('accepts only the fixed event shape', () => {
    expect(parseTelemetryBatch(good)).toEqual(good);
    for (const extra of [
      { ...good, location: 'Chicago' },
      { ...good, events: [{ ...good.events[0], lat: 41.88 }] },
      { ...good, events: [{ ...good.events[0], detail: 'Chicago' }] },
      { ...good, events: [{ ...good.events[0], name: 'search' }] },
      { ...good, events: [{ ...good.events[0], id: 'not-random' }] },
      { ...good, events: Array(21).fill(good.events[0]) },
      { ...good, events: [good.events[0], good.events[0]] },
    ]) expect(parseTelemetryBatch(extra)).toBeNull();
  });
});
