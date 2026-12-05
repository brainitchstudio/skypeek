import { NextResponse } from 'next/server';
import { joinHistory, parseFile, parseIndex, pickFiles, PROBSEVERE_BASE, type StormObject } from '@/lib/probSevere';
import { acquireCapacity, capacityExceeded } from '@/lib/serverCapacity';

export const runtime = 'nodejs';

const MAX_CACHED = 8;
const cache = new Map<string, StormObject[]>(); // files never change once published
let latest: { at: number; data: { at: number; storms: ReturnType<typeof joinHistory> } } | null = null;
let pending: Promise<{ at: number; storms: ReturnType<typeof joinHistory> }> | null = null;

async function loadFile(name: string, at: number) {
  const hit = cache.get(name);
  if (hit) return hit;
  const response = await fetch(PROBSEVERE_BASE + name, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`ProbSevere file: ${response.status}`);
  const storms = parseFile(await response.json(), at);
  cache.set(name, storms);
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return storms;
}

async function loadLatest() {
  if (latest && Date.now() - latest.at < 60_000) return latest.data;
  if (pending) return pending;
  pending = (async () => {
    const index = await fetch(PROBSEVERE_BASE, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!index.ok) throw new Error(`ProbSevere index: ${index.status}`);
    const [newest, ...older] = pickFiles(parseIndex(await index.text()));
    if (!newest) throw new Error('No ProbSevere files');
    const storms = await loadFile(newest.name, newest.at);
    const history = (await Promise.allSettled(older.map(f => loadFile(f.name, f.at)))).flatMap(r => (r.status === 'fulfilled' ? [r.value] : []));
    const data = { at: newest.at, storms: joinHistory(storms, history) };
    latest = { at: Date.now(), data };
    return data;
  })();
  try { return await pending; }
  finally { pending = null; }
}

export async function GET() {
  if (latest && Date.now() - latest.at < 60_000) return NextResponse.json(latest.data, { headers: { 'cache-control': 'public, max-age=60' } });
  const release = acquireCapacity('storms');
  if (!release) return capacityExceeded();
  try {
    return NextResponse.json(await loadLatest(), { headers: { 'cache-control': 'public, max-age=60' } });
  } catch {
    return NextResponse.json({ error: 'Storm outlines unavailable' }, { status: 503 });
  } finally { release(); }
}
