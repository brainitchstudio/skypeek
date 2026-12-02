import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { betaAdminCookieName } from '@/lib/betaGate';
import { validOwnerSession } from '@/lib/ownerAuth';
import { readHomeContent } from '@/lib/homeContent';
import HomeEditor from './HomeEditor';
import './editor.css';

export const dynamic = 'force-dynamic';

export default async function HomeEditorPage() {
  if (!await validOwnerSession((await cookies()).get(betaAdminCookieName())?.value)) redirect('/admin');
  return <main className="home-editor-page"><div className="home-editor-card"><a href="/admin">← Owner tools</a><h1>Information page</h1><p>Edit the words visitors see at /info. Saved changes appear on the next page load, with no app redeployment.</p><HomeEditor initial={readHomeContent()} /></div></main>;
}
