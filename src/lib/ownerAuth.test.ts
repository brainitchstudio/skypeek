import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { betaAdminCookieName, issueBetaAdminSession } from './betaGate';
import { closeDatabase } from './database';
import { validOwnerSession } from './ownerAuth';
import { requirePasskey } from './ownerMarker';
import { defaultHomeContent } from './homeContent';
import { POST } from '@/app/api/home-content/route';
import { POST as codeManager } from '@/app/api/beta-admin/route';

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'sky-peek-db-outage-'));
  vi.stubEnv('SKY_PEEK_DATA_DIR', directory);
  vi.stubEnv('BETA_ACCESS_CODE', 'weather-visitor-test-code');
  vi.stubEnv('BETA_SESSION_SECRET', 'owner-outage-test-session-secret-32-chars');
  vi.stubEnv('BETA_ADMIN_CODE', 'owner-outage-test-code-long-enough');
  vi.stubEnv('SKY_PEEK_DATABASE_URL', 'mysql://root@localhost/sky_peek_test?socketPath=/private/tmp/no-such-sky-peek-mysql.sock');
});
afterEach(async () => {
  await closeDatabase();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

it('denies owner access when its configured database is unavailable', async () => {
  const legacyToken = issueBetaAdminSession();
  await expect(validOwnerSession(legacyToken)).rejects.toThrow();
  const request = new NextRequest('https://skypeek.example/api/home-content', {
    method: 'POST', headers: { origin: 'https://skypeek.example', 'content-type': 'application/json',
      cookie: `${betaAdminCookieName()}=${legacyToken}` },
    body: JSON.stringify(defaultHomeContent),
  });
  expect((await POST(request)).status).toBe(503);
  const ownerCode = new NextRequest('https://skypeek.example/api/beta-admin', {
    method: 'POST', headers: { origin: 'https://skypeek.example', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ intent: 'login', code: 'owner-outage-test-code-long-enough' }),
  });
  expect((await codeManager(ownerCode)).status).toBe(503);
});

it('does not reopen the owner code if database configuration is removed after enrollment', async () => {
  const legacyToken = issueBetaAdminSession();
  requirePasskey();
  vi.stubEnv('SKY_PEEK_DATABASE_URL', '');
  await expect(validOwnerSession(legacyToken)).rejects.toThrow('database configuration is missing');
});
