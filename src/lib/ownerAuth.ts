import { createSession, readSession, revokePrincipal, revokeSession } from './sessionStore';
import { BETA_ADMIN_FRESH_MS, BETA_ADMIN_IDLE_MS, BETA_ADMIN_SESSION_SECONDS, freshBetaAdminSession, ownerSessionBinding, ownerSessionReady, revokeBetaAdminSession, validBetaAdminSession } from './betaGate';
import { databaseConfigured } from './database';
import { ownerSecurity } from './ownerStore';
import { passkeyRequired } from './ownerMarker';

export async function ownerMode(): Promise<'legacy' | 'passkey'> {
  if (!databaseConfigured()) {
    if (passkeyRequired()) throw new Error('Owner database configuration is missing after passkey enrollment');
    return 'legacy';
  }
  return (await ownerSecurity()).legacyAllowed ? 'legacy' : 'passkey';
}

export async function validOwnerSession(token: string | undefined, now = Date.now()): Promise<boolean> {
  const mode = await ownerMode(); // Database failure denies access.
  return mode === 'legacy' ? validBetaAdminSession(token, now)
    : Boolean(readSession(token, 'owner', ownerSessionBinding(), now, BETA_ADMIN_IDLE_MS));
}

export async function freshOwnerSession(token: string | undefined, now = Date.now()): Promise<boolean> {
  const mode = await ownerMode();
  if (mode === 'legacy') return freshBetaAdminSession(token, now);
  const session = readSession(token, 'owner', ownerSessionBinding(), now, BETA_ADMIN_IDLE_MS);
  return Boolean(session && now - session.created < BETA_ADMIN_FRESH_MS);
}

export function issuePasskeyOwnerSession(now = Date.now()) {
  if (!ownerSessionReady()) throw new Error('Owner session configuration is unavailable');
  return createSession('owner', 'passkey', ownerSessionBinding(), now + BETA_ADMIN_SESSION_SECONDS * 1000, now);
}

export async function revokeOwnerSession(token: string | undefined, all = false) {
  const mode = await ownerMode();
  if (mode === 'legacy') {
    revokeBetaAdminSession(token, all);
    return;
  }
  const session = readSession(token, 'owner', ownerSessionBinding(), Date.now());
  if (all && session) revokePrincipal(session.principal);
  revokeSession(token);
}
