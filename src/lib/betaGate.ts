import { createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { configDirectory, installedConfig } from './installation';
import { createSession, readSession, revokePrincipal, revokeSession } from './sessionStore';

// Cookie names stay stable so existing owner sessions survive the public cutover.
export const BETA_ADMIN_COOKIE = '__Host-sky-peek-beta-admin';
export const BETA_ADMIN_COOKIE_DEV = 'sky-peek-beta-admin-dev';
export const BETA_ADMIN_SESSION_SECONDS = 4 * 60 * 60;
export const BETA_ADMIN_IDLE_MS = 15 * 60_000;
export const BETA_ADMIN_FRESH_MS = 5 * 60_000;
const HASH_PATTERN = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{64})$/;

export function betaAdminCookieName() {
  return process.env.NODE_ENV === 'production' ? BETA_ADMIN_COOKIE : BETA_ADMIN_COOKIE_DEV;
}

function sessionSecret() { return installedConfig()?.sessionSecret ?? process.env.BETA_SESSION_SECRET ?? ''; }
function adminCode() {
  try {
    const verifier = readFileSync(join(configDirectory(), '.sky-peek-owner-code'), 'utf8').trim();
    return HASH_PATTERN.test(verifier) ? verifier : '';
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return '';
  }
  return installedConfig()?.adminCode ?? process.env.BETA_ADMIN_CODE;
}

/** Separate passkey sessions from legacy owner-code sessions. */
export function ownerSessionBinding() { return `owner-passkey:${sessionSecret()}`; }

function equal(a: string, b: string) {
  const first = createHash('sha256').update(a).digest();
  const second = createHash('sha256').update(b).digest();
  return timingSafeEqual(first, second);
}

export function betaAdminReady() {
  return ownerSessionReady() && (adminCode()?.length ?? 0) >= 20;
}

export function ownerSessionReady() { return sessionSecret().length >= 32; }

export function acceptsBetaAdminCode(input: string) {
  if (!betaAdminReady() || input.length > 512) return false;
  const stored = adminCode()!;
  const match = HASH_PATTERN.exec(stored);
  if (stored.startsWith('scrypt$') && !match) return false;
  if (!match) return equal(input, stored);
  return timingSafeEqual(scryptSync(input, Buffer.from(match[1], 'hex'), 32), Buffer.from(match[2], 'hex'));
}

export function issueBetaAdminSession(now = Date.now()) {
  if (!betaAdminReady()) throw new Error('Owner access is not configured');
  return createSession('owner', 'owner', `${sessionSecret()}:${adminCode()!}`, now + BETA_ADMIN_SESSION_SECONDS * 1000, now);
}

function ownerSession(value: string | undefined, now: number) {
  return betaAdminReady() ? readSession(value, 'owner', `${sessionSecret()}:${adminCode()!}`, now, BETA_ADMIN_IDLE_MS) : null;
}

export function validBetaAdminSession(value: string | undefined, now = Date.now()) {
  return !!ownerSession(value, now);
}

export function freshBetaAdminSession(value: string | undefined, now = Date.now()) {
  const session = ownerSession(value, now);
  return !!session && now - session.created < BETA_ADMIN_FRESH_MS;
}

export function revokeBetaAdminSession(value: string | undefined, all = false) {
  const session = ownerSession(value, Date.now());
  if (all && session) revokePrincipal(session.principal);
  revokeSession(value);
}
