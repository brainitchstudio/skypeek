import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const uri = process.env.SKY_PEEK_DATABASE_URL;
if (!uri) throw new Error('Set SKY_PEEK_DATABASE_URL before running migrations');
const root = fileURLToPath(new URL('../migrations/', import.meta.url));
const db = await mysql.createConnection(uri);
try {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
    checksum CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB`);
  const files = readdirSync(root).filter(name => /^\d+_[a-z0-9_]+\.sql$/.test(name)).sort();
  for (const file of files) {
    const sql = readFileSync(join(root, file), 'utf8');
    const checksum = createHash('sha256').update(sql).digest('hex');
    const [rows] = await db.query('SELECT checksum FROM schema_migrations WHERE version = ?', [file]);
    if (rows.length) {
      if (rows[0].checksum !== checksum) throw new Error(`Migration changed after application: ${file}`);
      continue;
    }
    for (const statement of sql.split(';').map(s => s.trim()).filter(Boolean)) await db.query(statement);
    await db.query('INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)', [file, checksum]);
    process.stdout.write(`Applied ${file}\n`);
  }
} finally {
  await db.end();
}
