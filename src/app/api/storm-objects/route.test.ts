import { afterEach, expect, it, vi } from 'vitest';
import { GET } from './route';

afterEach(() => vi.unstubAllGlobals());

it('shares one upstream fetch across concurrent requests and serves a fresh cached result', async () => {
  const fetcher = vi.fn(async (url: string) => url.endsWith('PROBSEVERE/')
    ? new Response('<a href="MRMS_PROBSEVERE_20261202_120000.json">latest</a>')
    : Response.json({ features: [] }));
  vi.stubGlobal('fetch', fetcher);
  const responses = await Promise.all([GET(), GET()]);
  expect(responses.map(r => r.status)).toEqual([200, 200]);
  expect(fetcher).toHaveBeenCalledTimes(2); // index plus the selected file
  expect(await responses[0].json()).toEqual(await responses[1].json());
  expect((await GET()).status).toBe(200);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
