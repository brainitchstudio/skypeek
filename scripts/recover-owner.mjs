import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import mysql from 'mysql2/promise';

const uri = process.env.SKY_PEEK_DATABASE_URL;
if (!uri) throw new Error('Set SKY_PEEK_DATABASE_URL before recovery');
if (process.stdin.isTTY) throw new Error('Pipe the saved recovery key through standard input; do not pass it as a command argument');
let key = '';
for await (const part of process.stdin) {
  key += part.toString('utf8');
  if (key.length > 256) throw new Error('Invalid recovery key');
}
key = key.trim();
if (!/^[A-Za-z0-9_-]{43}$/.test(key)) throw new Error('Invalid recovery key');
const supplied = createHash('sha256').update(key).digest();
key = '';
const cwd = process.cwd();
const marker = `${sep}hbuilds${sep}`;
const position = cwd.indexOf(marker);
const dataDirectory = process.env.SKY_PEEK_DATA_DIR ? resolve(process.env.SKY_PEEK_DATA_DIR)
  : position < 0 ? cwd : join(cwd.slice(0, position), '.sky-peek-data');
const db = await mysql.createConnection(uri);
try {
  await db.beginTransaction();
  const [rows] = await db.query('SELECT recovery_hash FROM owner_security WHERE id = 1 FOR UPDATE');
  const stored = rows[0]?.recovery_hash;
  if (!Buffer.isBuffer(stored) || !timingSafeEqual(stored, supplied)) throw new Error('Recovery key was not accepted');
  await db.query('DELETE FROM owner_passkeys');
  await db.query('DELETE FROM owner_challenges');
  await db.query('UPDATE owner_security SET recovery_until = DATE_ADD(NOW(3), INTERVAL 10 MINUTE) WHERE id = 1');
  await db.query('INSERT INTO owner_audit (action) VALUES (?)', ['recovery_window_opened']);
  // Revoke every prior passkey session before committing the recovery window.
  const principal = createHash('sha256').update('owner:passkey').digest('hex');
  const sessions = join(dataDirectory, '.sky-peek-sessions');
  mkdirSync(sessions, { recursive: true, mode: 0o700 });
  const generation = join(sessions, `${principal}.generation`);
  const temporary = `${generation}.${randomBytes(16).toString('hex')}.tmp`;
  writeFileSync(temporary, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 });
  renameSync(temporary, generation);
  await db.commit();
  process.stdout.write('Recovery window opened for 10 minutes. Sign in with the existing owner code and enroll a new passkey.\n');
} catch (error) {
  await db.rollback();
  throw error;
} finally {
  await db.end();
}
