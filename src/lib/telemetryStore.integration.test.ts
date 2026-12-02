import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { RowDataPacket } from 'mysql2';
import { closeDatabase, database } from './database';
import { storeTelemetry } from './telemetryStore';

const testUrl = process.env.SKY_PEEK_TEST_DATABASE_URL;
const suite = testUrl ? describe : describe.skip;

suite('usage storage integration', () => {
  beforeAll(async () => {
    if (!testUrl || !new URL(testUrl).pathname.includes('_test')) throw new Error('Use an isolated _test database');
    vi.stubEnv('SKY_PEEK_DATABASE_URL', testUrl);
    for (const table of ['usage_events', 'usage_daily', 'usage_ingest_windows']) await database().query(`DELETE FROM ${table}`);
  });
  afterAll(async () => {
    if (testUrl) {
      for (const table of ['usage_events', 'usage_daily', 'usage_ingest_windows']) await database().query(`DELETE FROM ${table}`);
      await closeDatabase();
    }
    vi.unstubAllEnvs();
  });

  it('stores fixed events once and enforces the database-wide minute ceiling', async () => {
    const batch = { session: 'a'.repeat(32), version: '1.7.1', events: [{ id: 'b'.repeat(32), name: 'screen_viewed' as const, detail: 'radar' }] };
    expect(await storeTelemetry(batch)).toBe('stored');
    expect(await storeTelemetry(batch)).toBe('stored');
    const [daily] = await database().query<(RowDataPacket & { event_count: number })[]>('SELECT event_count FROM usage_daily');
    expect(Number(daily[0].event_count)).toBe(1);
    await database().query("UPDATE usage_ingest_windows SET event_count = 500 WHERE window_kind = 'minute'");
    expect(await storeTelemetry({ ...batch, events: [{ ...batch.events[0], id: 'c'.repeat(32) }] })).toBe('limited');
    const [events] = await database().query<RowDataPacket[]>('SELECT id FROM usage_events');
    expect(events).toHaveLength(1);
  });
});
