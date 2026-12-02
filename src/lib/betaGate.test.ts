import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomBytes, scryptSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { acceptsBetaAdminCode, betaAdminReady, BETA_ADMIN_FRESH_MS, BETA_ADMIN_IDLE_MS, BETA_ADMIN_SESSION_SECONDS, freshBetaAdminSession, issueBetaAdminSession, ownerSessionReady, revokeBetaAdminSession, validBetaAdminSession } from './betaGate';

const secret = 'a-long-private-signing-secret-that-stays-on-the-server';
const code = 'owner-only-code-with-high-entropy-2026';

describe('owner sessions after public access', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('BETA_SESSION_SECRET', secret);
    vi.stubEnv('BETA_ADMIN_CODE', code);
    vi.stubEnv('BETA_ACCESS_CODE', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('works without any visitor code but requires owner configuration', () => {
    expect(betaAdminReady()).toBe(true);
    expect(acceptsBetaAdminCode(code)).toBe(true);
    expect(acceptsBetaAdminCode('incorrect-owner-code')).toBe(false);
    vi.stubEnv('BETA_SESSION_SECRET', '');
    expect(betaAdminReady()).toBe(false);
    expect(acceptsBetaAdminCode(code)).toBe(false);
  });

  it('keeps passkey session configuration when the bootstrap owner code is removed', () => {
    vi.stubEnv('BETA_ADMIN_CODE', '');
    expect(ownerSessionReady()).toBe(true);
    expect(betaAdminReady()).toBe(false);
  });

  it('expires, revokes, and rotates legacy bootstrap owner sessions', () => {
    const now = Date.now();
    const token = issueBetaAdminSession(now);
    expect(validBetaAdminSession(token, now + 1000)).toBe(true);
    expect(freshBetaAdminSession(token, now + BETA_ADMIN_FRESH_MS)).toBe(false);
    expect(validBetaAdminSession(token, now + BETA_ADMIN_IDLE_MS + BETA_ADMIN_FRESH_MS)).toBe(false);
    expect(validBetaAdminSession(token, now + BETA_ADMIN_SESSION_SECONDS * 1000)).toBe(false);
    const another = issueBetaAdminSession();
    revokeBetaAdminSession(another);
    expect(validBetaAdminSession(another)).toBe(false);
    const rotating = issueBetaAdminSession();
    vi.stubEnv('BETA_ADMIN_CODE', 'another-private-owner-code-with-entropy');
    expect(validBetaAdminSession(rotating)).toBe(false);
  });

  it('uses a private installed verifier, invalidates old sessions, and fails closed for a damaged verifier', () => {
    const directory = mkdtempSync(join(tmpdir(), 'sky-peek-owner-code-test-'));
    vi.stubEnv('SKY_PEEK_DATA_DIR', directory);
    try {
      const previous = issueBetaAdminSession();
      const newCode = 'a'.repeat(192);
      const salt = randomBytes(16);
      const verifier = `scrypt$${salt.toString('hex')}$${scryptSync(newCode, salt, 32).toString('hex')}`;
      const path = join(directory, '.sky-peek-owner-code');
      writeFileSync(path, verifier);
      expect(acceptsBetaAdminCode(newCode)).toBe(true);
      expect(acceptsBetaAdminCode(code)).toBe(false);
      expect(validBetaAdminSession(previous)).toBe(false);
      writeFileSync(path, 'damaged');
      expect(betaAdminReady()).toBe(false);
      expect(acceptsBetaAdminCode(code)).toBe(false);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
});
