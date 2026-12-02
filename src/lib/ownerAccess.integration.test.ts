import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { NextRequest } from 'next/server';
import { betaAdminCookieName, issueBetaAdminSession } from './betaGate';
import { closeDatabase, database } from './database';
import { issuePasskeyOwnerSession, ownerMode, revokeOwnerSession, validOwnerSession } from './ownerAuth';
import { consumeChallenge, enrollOwnerPasskey, ownerCredential, ownerSecurity, saveChallenge, updateOwnerCounter } from './ownerStore';
import { POST as passkeyRoute } from '@/app/api/owner/passkey/route';
import { POST as homeContentRoute } from '@/app/api/home-content/route';
import { defaultHomeContent } from './homeContent';

const testUrl = process.env.SKY_PEEK_TEST_DATABASE_URL;
const suite = testUrl ? describe : describe.skip;
let dataDir = '';

suite('owner database and passkey integration', () => {
  beforeAll(async () => {
    if (!testUrl || !new URL(testUrl).pathname.includes('_test')) throw new Error('Use an isolated _test database');
    dataDir = mkdtempSync(join(tmpdir(), 'sky-peek-owner-test-'));
    vi.stubEnv('SKY_PEEK_DATABASE_URL', testUrl);
    vi.stubEnv('SKY_PEEK_DATA_DIR', dataDir);
    vi.stubEnv('SKY_PEEK_PUBLIC_ORIGIN', 'https://skypeek.example');
    vi.stubEnv('BETA_ACCESS_CODE', 'integration-visitor-code-123');
    vi.stubEnv('BETA_SESSION_SECRET', 'integration-owner-secret-at-least-32-bytes');
    vi.stubEnv('BETA_ADMIN_CODE', 'integration-owner-code-at-least-20-bytes');
    const db = database();
    for (const table of ['owner_challenges', 'owner_passkeys', 'owner_security', 'owner_audit']) await db.query(`DELETE FROM ${table}`);
  });
  beforeEach(() => {
    vi.stubEnv('SKY_PEEK_DATA_DIR', dataDir);
    vi.stubEnv('BETA_ADMIN_CODE', 'integration-owner-code-at-least-20-bytes');
  });
  afterAll(async () => {
    if (testUrl) {
      const db = database();
      for (const table of ['owner_challenges', 'owner_passkeys', 'owner_security', 'owner_audit']) await db.query(`DELETE FROM ${table}`);
      await closeDatabase();
    }
    vi.unstubAllEnvs();
    if (dataDir) rmSync(dataDir, { recursive: true, force: true });
  });

  it('uses a challenge once, replaces code sessions, and requires a live passkey session', async () => {
    const codeSession = issueBetaAdminSession();
    expect(await ownerMode()).toBe('legacy');
    expect(await validOwnerSession(codeSession)).toBe(true);
    const challengeToken = 'a'.repeat(43);
    await saveChallenge(challengeToken, 'register', 'challenge-123');
    expect(await consumeChallenge(challengeToken, 'register')).toBe('challenge-123');
    expect(await consumeChallenge(challengeToken, 'register')).toBeNull();

    const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const jwk = pair.publicKey.export({ format: 'jwk' });
    const coseKey = Buffer.concat([
      Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20]), Buffer.from(jwk.x!, 'base64url'),
      Buffer.from([0x22, 0x58, 0x20]), Buffer.from(jwk.y!, 'base64url'),
    ]);
    const credential = { id: randomBytes(16).toString('base64url'), publicKey: new Uint8Array(coseKey), counter: 0, transports: ['internal'] };
    const { recoveryKey, recoveryId } = await enrollOwnerPasskey(credential);
    expect(recoveryKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(recoveryId).toMatch(/^[a-f0-9]{8}$/);
    expect((await ownerSecurity()).enrolled).toBe(true);
    expect(await ownerMode()).toBe('passkey');
    expect(await validOwnerSession(codeSession)).toBe(false);
    vi.stubEnv('BETA_ADMIN_CODE', '');
    const passkeySession = issuePasskeyOwnerSession();
    expect(await validOwnerSession(passkeySession)).toBe(true);
    const homeRequest = (session: string) => new NextRequest('https://skypeek.example/api/home-content', {
      method: 'POST', headers: { origin: 'https://skypeek.example', 'content-type': 'application/json',
        cookie: `${betaAdminCookieName()}=${session}` }, body: JSON.stringify(defaultHomeContent),
    });
    expect((await homeContentRoute(homeRequest(codeSession))).status).toBe(401);
    expect((await homeContentRoute(homeRequest(passkeySession))).status).toBe(200);
    expect(await validOwnerSession(passkeySession, Date.now() + 4 * 3600_000)).toBe(false);
    const loggedOut = issuePasskeyOwnerSession();
    await revokeOwnerSession(loggedOut);
    expect(await validOwnerSession(loggedOut)).toBe(false);
    expect((await ownerCredential(credential.id))?.counter).toBe(0);
    await updateOwnerCounter(credential, 1);
    expect((await ownerCredential(credential.id))?.counter).toBe(1);
    await expect(updateOwnerCounter(credential, 2)).rejects.toThrow();
    await expect(enrollOwnerPasskey(credential)).rejects.toThrow();

    const codeLogin = new NextRequest('https://skypeek.example/api/beta-admin', {
      method: 'POST', headers: { origin: 'https://skypeek.example', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ intent: 'login', code: 'integration-owner-code-at-least-20-bytes' }),
    });
    const { POST } = await import('@/app/api/beta-admin/route');
    expect((await POST(codeLogin)).status).toBe(410);

    const authOptions = await passkeyRoute(new NextRequest('https://skypeek.example/api/owner/passkey', {
      method: 'POST', headers: { origin: 'https://skypeek.example', 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'authentication-options' }),
    }));
    expect(authOptions.status).toBe(200);
    const authCookie = authOptions.headers.get('set-cookie')?.split(';')[0];
    const authChallenge = (await authOptions.json()).options.challenge as string;
    const authData = Buffer.alloc(37);
    createHash('sha256').update('skypeek.example').digest().copy(authData, 0);
    authData[32] = 0x05; // user present and verified
    authData.writeUInt32BE(2, 33);
    const clientData = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: authChallenge, origin: 'https://skypeek.example', crossOrigin: false }));
    const signature = sign('sha256', Buffer.concat([authData, createHash('sha256').update(clientData).digest()]), pair.privateKey);
    const assertion = {
      id: credential.id, rawId: credential.id, type: 'public-key',
      response: { authenticatorData: authData.toString('base64url'), clientDataJSON: clientData.toString('base64url'), signature: signature.toString('base64url') },
      clientExtensionResults: {},
    };
    const authRequest = (claimed: unknown) => new NextRequest('https://skypeek.example/api/owner/passkey', {
      method: 'POST', headers: { origin: 'https://skypeek.example', 'content-type': 'application/json', cookie: authCookie! },
      body: JSON.stringify({ action: 'authentication-verify', credential: claimed }),
    });
    const authResponse = await passkeyRoute(authRequest(assertion));
    expect(authResponse.status).toBe(200);
    const ownerCookie = authResponse.cookies.get(betaAdminCookieName())?.value;
    expect(await validOwnerSession(ownerCookie)).toBe(true);
    expect((await passkeyRoute(authRequest(assertion))).status).toBe(400);

    const wrongRecovery = spawnSync(process.execPath, ['scripts/recover-owner.mjs'], {
      cwd: process.cwd(), input: 'x'.repeat(43),
      env: { ...process.env, SKY_PEEK_DATABASE_URL: testUrl!, SKY_PEEK_DATA_DIR: dataDir }, encoding: 'utf8',
    });
    expect(wrongRecovery.status).not.toBe(0);
    expect(await ownerMode()).toBe('passkey');
    const recovered = spawnSync(process.execPath, ['scripts/recover-owner.mjs'], {
      cwd: process.cwd(), input: recoveryKey,
      env: { ...process.env, SKY_PEEK_DATABASE_URL: testUrl!, SKY_PEEK_DATA_DIR: dataDir }, encoding: 'utf8',
    });
    expect(recovered.status, recovered.stderr).toBe(0);
    expect(await ownerMode()).toBe('legacy');
    expect(await validOwnerSession(passkeySession)).toBe(false);
    expect((await ownerCredential(credential.id))).toBeNull();
  });

  it('rejects malformed passkey replies and consumes their challenge', async () => {
    const owner = issueBetaAdminSession();
    const make = (action: string, credential?: unknown, cookie?: string) => new NextRequest('https://skypeek.example/api/owner/passkey', {
      method: 'POST', headers: { origin: 'https://skypeek.example', 'content-type': 'application/json',
        cookie: `${betaAdminCookieName()}=${owner}${cookie ? `; ${cookie}` : ''}` }, body: JSON.stringify({ action, credential }),
    });
    const options = await passkeyRoute(make('registration-options'));
    expect(options.status).toBe(200);
    const challengeCookie = options.headers.get('set-cookie')?.split(';')[0];
    expect(challengeCookie).toBeTruthy();
    const invalid = await passkeyRoute(make('registration-verify', { id: 'forged' }, challengeCookie));
    expect(invalid.status).toBe(400);
    const replay = await passkeyRoute(make('registration-verify', { id: 'forged' }, challengeCookie));
    expect(replay.status).toBe(400);
    expect((await ownerSecurity()).legacyAllowed).toBe(true);
    await database().query('DELETE FROM owner_security WHERE id = 1');
    await expect(ownerMode()).rejects.toThrow('database state is missing');
  });
});
