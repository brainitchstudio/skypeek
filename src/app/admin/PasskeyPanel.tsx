'use client';

import { useState } from 'react';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';

async function passkeyRequest(action: string, credential?: unknown) {
  const response = await fetch('/api/owner/passkey', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
    body: JSON.stringify({ action, credential }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Passkey request failed.');
  return data;
}

export function PasskeyPanel({ enroll }: { enroll: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recovery, setRecovery] = useState<{ key: string; id: string } | null>(null);

  async function run() {
    setBusy(true); setError('');
    try {
      if (enroll) {
        const { options } = await passkeyRequest('registration-options');
        const credential = await startRegistration({ optionsJSON: options });
        const result = await passkeyRequest('registration-verify', credential);
        setRecovery({ key: result.recoveryKey, id: result.recoveryId });
      } else {
        const { options } = await passkeyRequest('authentication-options');
        const credential = await startAuthentication({ optionsJSON: options });
        await passkeyRequest('authentication-verify', credential);
        window.location.assign('/admin');
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Passkey operation failed.'); }
    finally { setBusy(false); }
  }

  if (recovery) return <div className="access-passkey-recovery" role="status">
    <h2>Save your recovery key now</h2>
    <p>This is shown once. Store it in your password manager or another safe place. The short ID identifies the key but cannot unlock anything.</p>
    <p>Key ID: <code>{recovery.id}</code></p>
    <pre>{recovery.key}</pre>
    <button type="button" onClick={() => void navigator.clipboard.writeText(recovery.key)}>Copy recovery key</button>
    <a className="access-secondary" href="/admin">I saved it · Continue</a>
  </div>;
  return <div>
    {enroll && <p>Enroll a passkey to replace the owner code. Your existing owner session must be less than five minutes old.</p>}
    <button type="button" onClick={() => void run()} disabled={busy}>{busy ? 'Waiting for passkey…' : enroll ? 'Enroll owner passkey' : 'Sign in with passkey'}</button>
    {error && <p className="access-error" role="alert">{error}</p>}
  </div>;
}
