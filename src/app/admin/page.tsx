import type { Metadata } from 'next';
import { CloudSun } from 'lucide-react';
import { cookies } from 'next/headers';
import { betaAdminCookieName, betaAdminReady, ownerSessionReady } from '@/lib/betaGate';
import { databaseConfigured } from '@/lib/database';
import { ownerMode, validOwnerSession } from '@/lib/ownerAuth';
import { PasskeyPanel } from './PasskeyPanel';
import '../access/access.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'SkyPeek owner tools', robots: { index: false, follow: false } };

export default async function BetaAdminPage({ searchParams }: { searchParams: Promise<{ invalid?: string; reauthenticate?: string }> }) {
  const params = await searchParams;
  let ready = false;
  let mode: 'legacy' | 'passkey' = 'legacy';
  let available = ready;
  let signedIn = false;
  try {
    mode = await ownerMode();
    ready = mode === 'passkey' ? ownerSessionReady() : betaAdminReady();
    available = ready;
    signedIn = ready && params.reauthenticate !== '1' && await validOwnerSession((await cookies()).get(betaAdminCookieName())?.value);
  } catch { available = false; }
  const invalid = params.invalid === '1';
  return <main className="access-page">
    <section className="access-card access-admin-card">
      <div className="access-mark" aria-hidden="true"><CloudSun size={30} strokeWidth={1.8} /></div>
      <p className="access-eyebrow">SKY PEEK · OWNER</p>
      <h1>Owner tools</h1>
      {!available ? <p className="access-error" role="alert">Owner management is temporarily unavailable. Check the owner configuration and database.</p> : signedIn ? <>
        <p>Manage public information and review opt-in usage.</p>
        {databaseConfigured() && mode === 'legacy' && <PasskeyPanel enroll />}
        <a className="access-secondary" href="/admin/homepage">Edit information page →</a>
        <a className="access-secondary" href="/admin/usage">View opt-in usage →</a>
        <form action="/api/beta-admin" method="post"><input type="hidden" name="intent" value="logout" /><button type="submit" className="access-secondary">Sign out of owner tools</button></form>
        <form action="/api/beta-admin" method="post"><input type="hidden" name="intent" value="logout-all" /><button type="submit" className="access-secondary">Sign out all owner sessions</button></form>
      </> : mode === 'passkey' ? <PasskeyPanel enroll={false} /> : <>
        <p>Sign in with your private owner code to enroll a passkey.</p>
        <form action="/api/beta-admin" method="post">
          <input type="hidden" name="intent" value="login" />
          <label htmlFor="owner-code">Owner code</label>
          <input id="owner-code" name="code" type="password" autoComplete="off" required minLength={20} maxLength={512} aria-invalid={invalid} aria-describedby={invalid ? 'admin-error' : undefined} />
          {invalid && <p id="admin-error" className="access-error" role="alert">That owner code didn’t work.</p>}
          <button type="submit">Open owner tools</button>
        </form>
      </>}
    </section>
  </main>;
}
