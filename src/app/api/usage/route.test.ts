import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/telemetryStore', () => ({ storeTelemetry: vi.fn() }));
import { storeTelemetry } from '@/lib/telemetryStore';
import { POST } from './route';

const origin = 'https://skypeek.example';
const batch = { session: 'a'.repeat(32), version: '1.7.1', events: [{ id: 'b'.repeat(32), name: 'screen_viewed', detail: 'today' }] };
const request = (body: string, from = origin) => new NextRequest(`${origin}/api/usage`, {
  method: 'POST', headers: { origin: from, 'content-type': 'application/json' }, body,
});

describe('usage ingestion', () => {
  afterEach(() => vi.clearAllMocks());

  it('rejects foreign origins, sensitive fields, and oversized batches before storage', async () => {
    expect((await POST(request(JSON.stringify(batch), 'https://other.example'))).status).toBe(403);
    expect((await POST(request(JSON.stringify({ ...batch, place: 'Chicago' })))).status).toBe(400);
    expect((await POST(request('x'.repeat(5000)))).status).toBe(413);
    expect(storeTelemetry).not.toHaveBeenCalled();
  });

  it('accepts a valid batch and fails without affecting forecasts when storage is down', async () => {
    vi.mocked(storeTelemetry).mockResolvedValueOnce('stored').mockRejectedValueOnce(new Error('offline'));
    expect((await POST(request(JSON.stringify(batch)))).status).toBe(200);
    expect((await POST(request(JSON.stringify(batch)))).status).toBe(503);
  });
});
