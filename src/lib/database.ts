import { createPool, type Pool } from 'mysql2/promise';

let pool: Pool | null = null;

export function databaseConfigured() {
  return Boolean(process.env.SKY_PEEK_DATABASE_URL);
}

/** The app continues serving forecasts without a database; owner data does not. */
export function database(): Pool {
  const uri = process.env.SKY_PEEK_DATABASE_URL;
  if (!uri) throw new Error('Owner database is not configured');
  if (!pool) {
    const limit = Number(process.env.SKY_PEEK_DB_CONNECTION_LIMIT ?? 2);
    if (!Number.isInteger(limit) || limit < 1 || limit > 10) throw new Error('Invalid database connection limit');
    pool = createPool({ uri, connectionLimit: limit, waitForConnections: false, enableKeepAlive: true });
  }
  return pool;
}

export async function closeDatabase() {
  if (pool) await pool.end();
  pool = null;
}
