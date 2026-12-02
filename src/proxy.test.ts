import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from './proxy';
import { passkeyRequired } from '@/lib/ownerMarker';

vi.mock('@/lib/ownerMarker', () => ({ passkeyRequired: vi.fn(() => true) }));

const origin = 'https://skypeek.brainitch.studio';

describe('public proxy', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('BETA_SESSION_SECRET', 'a-long-private-signing-secret-that-stays-on-the-server');
    vi.stubEnv('BETA_ADMIN_CODE', 'owner-only-code-with-high-entropy-2026');
    vi.stubEnv('SKY_PEEK_PUBLIC_LAUNCH', '1');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('allows link visitors through without a visitor cookie', () => {
    for (const path of ['/', '/info', '/app', '/lab', '/design', '/api/geocode?address=test', '/api/location', '/api/storm-objects', '/api/usage']) {
      expect(proxy(new NextRequest(origin + path)).status).toBe(200);
    }
  });

  it('keeps installation closed until private owner setup exists', () => {
    vi.stubEnv('BETA_ADMIN_CODE', '');
    expect(proxy(new NextRequest(origin + '/app')).headers.get('location')).toBe(origin + '/install');
    expect(proxy(new NextRequest(origin + '/api/location')).status).toBe(503);
    expect(proxy(new NextRequest(origin + '/install')).status).toBe(200);
  });

  it('holds public access until the owner passkey marker exists', () => {
    vi.stubEnv('SKY_PEEK_PUBLIC_LAUNCH', '');
    expect(proxy(new NextRequest(origin + '/app')).status).toBe(503);
    vi.stubEnv('SKY_PEEK_PUBLIC_LAUNCH', '1');
    vi.mocked(passkeyRequired).mockReturnValueOnce(false);
    expect(proxy(new NextRequest(origin + '/app')).status).toBe(503);
    vi.mocked(passkeyRequired).mockReturnValueOnce(false);
    expect(proxy(new NextRequest(origin + '/api/location')).status).toBe(503);
    expect(proxy(new NextRequest(origin + '/admin')).status).toBe(200);
    expect(proxy(new NextRequest(origin + '/beta-admin')).status).toBe(200);
    expect(proxy(new NextRequest(origin + '/api/owner/passkey')).status).toBe(200);
  });

  it('overwrites forged nonce headers and disables HTML caching', () => {
    const request = () => new NextRequest(origin + '/app', { headers: { 'x-nonce': 'attacker-nonce', 'Content-Security-Policy': "script-src * 'unsafe-inline'" } });
    const first = proxy(request());
    const second = proxy(request());
    expect(first.headers.get('Content-Security-Policy')).not.toContain('attacker-nonce');
    expect(first.headers.get('Content-Security-Policy')).not.toBe(second.headers.get('Content-Security-Policy'));
    expect(first.headers.get('Cache-Control')).toBe('private, no-store');
  });
});
