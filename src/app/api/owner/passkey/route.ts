import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { betaAdminCookieName, revokeBetaAdminSession } from '@/lib/betaGate';
import { databaseConfigured } from '@/lib/database';
import { issuePasskeyOwnerSession, freshOwnerSession } from '@/lib/ownerAuth';
import { admitLogin } from '@/lib/loginLimit';
import { consumeChallenge, enrollOwnerPasskey, ownerCredential, ownerHasCredential, ownerSecurity, saveChallenge, updateOwnerCounter } from '@/lib/ownerStore';
import { boundedJson, bodyErrorStatus } from '@/lib/requestBody';

export const runtime = 'nodejs';
const CHALLENGE_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-sky-peek-passkey-challenge' : 'sky-peek-passkey-challenge-dev';
const noStore = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

function publicOrigin() {
  const value = process.env.SKY_PEEK_PUBLIC_ORIGIN;
  if (!value) throw new Error('Public origin is not configured');
  const url = new URL(value);
  if (url.origin !== value || (url.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && url.hostname === 'localhost'))) {
    throw new Error('Invalid public origin');
  }
  return url;
}

function sameOrigin(request: NextRequest, expected: URL) {
  return request.headers.get('origin') === expected.origin;
}

function challengeCookie(response: NextResponse, token: string, maxAge: number) {
  response.cookies.set(CHALLENGE_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge,
  });
}

export async function POST(request: NextRequest) {
  if (!databaseConfigured()) return noStore({ error: 'Passkey setup is unavailable.' }, 503);
  let origin: URL;
  try { origin = publicOrigin(); } catch { return noStore({ error: 'Passkey setup is unavailable.' }, 503); }
  if (!sameOrigin(request, origin)) return noStore({ error: 'Invalid origin.' }, 403);
  let body: unknown;
  try { body = await boundedJson(request, 16_384); }
  catch (error) { return noStore({ error: 'Invalid request.' }, bodyErrorStatus(error)); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || !('action' in body)) return noStore({ error: 'Invalid request.' }, 400);
  const action = body.action;
  const token = request.cookies.get(betaAdminCookieName())?.value;
  try {
    if (action === 'registration-options') {
      if (!await freshOwnerSession(token)) return noStore({ error: 'Sign in again before enrolling a passkey.' }, 401);
      const security = await ownerSecurity();
      if (!security.legacyAllowed) return noStore({ error: 'A passkey is already enrolled.' }, 409);
      const options = await generateRegistrationOptions({
        rpName: 'Sky Peek owner', rpID: origin.hostname, userName: 'owner', userDisplayName: 'Sky Peek owner',
        attestationType: 'none', timeout: 300_000,
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      });
      const challengeToken = randomBytes(32).toString('base64url');
      await saveChallenge(challengeToken, 'register', options.challenge);
      const response = noStore({ options });
      challengeCookie(response, challengeToken, 300);
      return response;
    }
    if (action === 'registration-verify') {
      if (!await freshOwnerSession(token)) return noStore({ error: 'Owner session expired.' }, 401);
      if (!('credential' in body) || !body.credential || typeof body.credential !== 'object') return noStore({ error: 'Invalid passkey response.' }, 400);
      const challenge = await consumeChallenge(request.cookies.get(CHALLENGE_COOKIE)?.value ?? '', 'register');
      if (!challenge) return noStore({ error: 'Passkey challenge expired or was already used.' }, 400);
      const verified = await verifyRegistrationResponse({
        response: body.credential as RegistrationResponseJSON, expectedChallenge: challenge,
        expectedOrigin: origin.origin, expectedRPID: origin.hostname, requireUserVerification: true,
      });
      if (!verified.verified) return noStore({ error: 'Passkey verification failed.' }, 400);
      const { recoveryKey, recoveryId } = await enrollOwnerPasskey(verified.registrationInfo.credential);
      const session = issuePasskeyOwnerSession();
      revokeBetaAdminSession(token, true);
      const response = noStore({ ok: true, recoveryKey, recoveryId });
      challengeCookie(response, '', 0);
      response.cookies.set(betaAdminCookieName(), session, {
        httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 4 * 3600,
      });
      return response;
    }
    if (action === 'authentication-options') {
      if (!(await ownerSecurity()).enrolled || !await ownerHasCredential()) return noStore({ error: 'Owner passkey is unavailable.' }, 503);
      const admission = admitLogin(request, 'owner');
      if (admission !== 200) return noStore({ error: 'Try again later.' }, admission);
      const options = await generateAuthenticationOptions({ rpID: origin.hostname, userVerification: 'required' });
      const challengeToken = randomBytes(32).toString('base64url');
      await saveChallenge(challengeToken, 'authenticate', options.challenge);
      const response = noStore({ options });
      challengeCookie(response, challengeToken, 300);
      return response;
    }
    if (action === 'authentication-verify') {
      const admission = admitLogin(request, 'owner');
      if (admission !== 200) return noStore({ error: 'Try again later.' }, admission);
      if (!('credential' in body) || !body.credential || typeof body.credential !== 'object') return noStore({ error: 'Invalid passkey response.' }, 400);
      const challenge = await consumeChallenge(request.cookies.get(CHALLENGE_COOKIE)?.value ?? '', 'authenticate');
      if (!challenge) return noStore({ error: 'Passkey challenge expired or was already used.' }, 400);
      const assertion = body.credential as AuthenticationResponseJSON;
      if (typeof assertion.id !== 'string') return noStore({ error: 'Invalid passkey response.' }, 400);
      const credential = await ownerCredential(assertion.id);
      if (!credential) return noStore({ error: 'Unknown passkey.' }, 401);
      const verified = await verifyAuthenticationResponse({
        response: assertion, expectedChallenge: challenge, expectedOrigin: origin.origin,
        expectedRPID: origin.hostname, credential, requireUserVerification: true,
      });
      if (!verified.verified) return noStore({ error: 'Passkey verification failed.' }, 401);
      await updateOwnerCounter(credential, verified.authenticationInfo.newCounter);
      const session = issuePasskeyOwnerSession();
      const response = noStore({ ok: true });
      challengeCookie(response, '', 0);
      response.cookies.set(betaAdminCookieName(), session, {
        httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 4 * 3600,
      });
      return response;
    }
    return noStore({ error: 'Invalid request.' }, 400);
  } catch (error) {
    if (error instanceof Error && /challenge|verification|credential|authenticator|origin|counter/i.test(error.message)) {
      return noStore({ error: 'Passkey verification failed.' }, 400);
    }
    return noStore({ error: 'Owner access is temporarily unavailable.' }, 503);
  }
}
