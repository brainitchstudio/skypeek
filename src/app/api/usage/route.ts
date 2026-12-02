import { NextRequest, NextResponse } from 'next/server';
import { boundedJson, bodyErrorStatus } from '@/lib/requestBody';
import { parseTelemetryBatch } from '@/lib/telemetrySchema';
import { storeTelemetry } from '@/lib/telemetryStore';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'no-store' };
let requestWindow = 0;
let requestCount = 0;

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== request.nextUrl.origin || request.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'Invalid origin.' }, { status: 403, headers });
  }
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== requestWindow) { requestWindow = minute; requestCount = 0; }
  if (++requestCount > 200) return NextResponse.json({ error: 'Usage collection is busy.' }, { status: 429, headers });
  let input: unknown;
  try { input = await boundedJson(request, 4096); }
  catch (error) { return NextResponse.json({ error: 'Invalid request.' }, { status: bodyErrorStatus(error), headers }); }
  const batch = parseTelemetryBatch(input);
  if (!batch) return NextResponse.json({ error: 'Invalid event batch.' }, { status: 400, headers });
  try {
    const result = await storeTelemetry(batch);
    if (result === 'limited') return NextResponse.json({ error: 'Usage collection is full.' }, { status: 429, headers });
  } catch { return NextResponse.json({ error: 'Usage collection is unavailable.' }, { status: 503, headers }); }
  return NextResponse.json({ ok: true }, { headers });
}
