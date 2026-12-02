import { beforeEach, describe, expect, it } from 'vitest';
import { acquireCapacity, capacityExceeded, resetCapacity } from './serverCapacity';

describe('server capacity', () => {
  beforeEach(resetCapacity);

  it('caps concurrent upstream work and releases slots once', () => {
    const releases = Array.from({ length: 4 }, () => acquireCapacity('outdoor', 60_000));
    expect(releases.every(Boolean)).toBe(true);
    expect(acquireCapacity('outdoor', 60_000)).toBeNull();
    releases[0]?.();
    releases[0]?.();
    expect(acquireCapacity('outdoor', 60_000)).not.toBeNull();
  });

  it('caps requests per minute and resets the window', () => {
    for (let i = 0; i < 30; i++) acquireCapacity('geocode', 60_000)?.();
    expect(acquireCapacity('geocode', 60_000)).toBeNull();
    expect(acquireCapacity('geocode', 120_000)).not.toBeNull();
    const response = capacityExceeded();
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('30');
  });
});
