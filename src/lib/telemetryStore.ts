import type { ResultSetHeader } from 'mysql2';
import { database } from './database';
import type { TelemetryBatch } from './telemetrySchema';

const MINUTE_LIMIT = 500;
const DAY_LIMIT = 5000;

export async function storeTelemetry(batch: TelemetryBatch): Promise<'stored' | 'limited'> {
  const connection = await database().getConnection();
  try {
    await connection.beginTransaction();
    // Database-wide ceilings also apply when the host runs more than one Node process.
    for (const [kind, limit, format] of [
      ['minute', MINUTE_LIMIT, '%Y-%m-%d %H:%i:00'],
      ['day', DAY_LIMIT, '%Y-%m-%d 00:00:00'],
    ] as const) {
      await connection.execute(
        `INSERT INTO usage_ingest_windows (window_kind, bucket_start) VALUES (?, DATE_FORMAT(UTC_TIMESTAMP(), '${format}')) ON DUPLICATE KEY UPDATE event_count = event_count`,
        [kind],
      );
      const [rows] = await connection.execute<({ event_count: number } & import('mysql2').RowDataPacket)[]>(
        `SELECT event_count FROM usage_ingest_windows WHERE window_kind = ? AND bucket_start = DATE_FORMAT(UTC_TIMESTAMP(), '${format}') FOR UPDATE`,
        [kind],
      );
      if (!rows[0] || rows[0].event_count + batch.events.length > limit) {
        await connection.rollback();
        return 'limited';
      }
      await connection.execute(
        `UPDATE usage_ingest_windows SET event_count = event_count + ? WHERE window_kind = ? AND bucket_start = DATE_FORMAT(UTC_TIMESTAMP(), '${format}')`,
        [batch.events.length, kind],
      );
    }
    const session = Buffer.from(batch.session, 'hex');
    for (const event of batch.events) {
      const [result] = await connection.execute<ResultSetHeader>(
        'INSERT IGNORE INTO usage_events (event_id, event_name, event_detail, app_version, ephemeral_session) VALUES (?, ?, ?, ?, ?)',
        [Buffer.from(event.id, 'hex'), event.name, event.detail, batch.version, session],
      );
      if (result.affectedRows) await connection.execute(
        'INSERT INTO usage_daily (day, event_name, event_detail, event_count) VALUES (UTC_DATE(), ?, ?, 1) ON DUPLICATE KEY UPDATE event_count = event_count + 1',
        [event.name, event.detail],
      );
    }
    await connection.commit();
    return 'stored';
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}
