import { createHash, randomBytes } from 'node:crypto';
import type { WebAuthnCredential } from '@simplewebauthn/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { database } from './database';
import { passkeyRequired, requirePasskey } from './ownerMarker';

type SecurityRow = RowDataPacket & { enrolled_once: number; legacy_allowed: number; recovery_active: number };
type CredentialRow = RowDataPacket & { credential_id: string; public_key: Buffer; sign_count: number; transports: string | string[] | null };

const digest = (value: string) => createHash('sha256').update(value).digest();

export async function ownerSecurity() {
  const [rows] = await database().query<SecurityRow[]>('SELECT enrolled_once, (NOT enrolled_once OR recovery_until > NOW(3)) AS legacy_allowed FROM owner_security WHERE id = 1');
  const row = rows[0];
  if (passkeyRequired() && !row?.enrolled_once) throw new Error('Owner passkey database state is missing');
  return {
    enrolled: Boolean(row?.enrolled_once),
    legacyAllowed: !row?.enrolled_once || Boolean(row.legacy_allowed),
  };
}

export async function ownerHasCredential() {
  const [rows] = await database().query<(RowDataPacket & { present: number })[]>('SELECT EXISTS(SELECT 1 FROM owner_passkeys) AS present');
  return Boolean(rows[0]?.present);
}

export async function ownerCredential(id: string): Promise<WebAuthnCredential | null> {
  if (id.length > 512) return null;
  const [rows] = await database().query<CredentialRow[]>('SELECT credential_id, public_key, sign_count, transports FROM owner_passkeys WHERE credential_id = ?', [id]);
  const row = rows[0];
  return row ? {
    id: row.credential_id, publicKey: new Uint8Array(row.public_key), counter: Number(row.sign_count),
    transports: row.transports ? (typeof row.transports === 'string' ? JSON.parse(row.transports) : row.transports) : undefined,
  } : null;
}

export async function saveChallenge(token: string, purpose: 'register' | 'authenticate', challenge: string) {
  await database().query('INSERT INTO owner_challenges (token_hash, purpose, challenge, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(3), INTERVAL 5 MINUTE))', [digest(token), purpose, challenge]);
}

/** A challenge is consumed even when its WebAuthn response proves invalid. */
export async function consumeChallenge(token: string, purpose: 'register' | 'authenticate'): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const hash = digest(token);
  const [rows] = await database().query<(RowDataPacket & { challenge: string })[]>(
    'SELECT challenge FROM owner_challenges WHERE token_hash = ? AND purpose = ? AND expires_at > NOW(3)', [hash, purpose],
  );
  if (!rows[0]) return null;
  const [result] = await database().query<ResultSetHeader>('DELETE FROM owner_challenges WHERE token_hash = ? AND purpose = ? AND expires_at > NOW(3)', [hash, purpose]);
  return result.affectedRows === 1 ? rows[0].challenge : null;
}

export async function enrollOwnerPasskey(credential: WebAuthnCredential): Promise<{ recoveryKey: string; recoveryId: string }> {
  const recoveryKey = randomBytes(32).toString('base64url');
  const recoveryHash = digest(recoveryKey);
  const recoveryId = recoveryHash.toString('hex').slice(0, 8); // a label, never an access code
  const connection = await database().getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('INSERT IGNORE INTO owner_security (id) VALUES (1)');
    const [rows] = await connection.query<SecurityRow[]>('SELECT enrolled_once, (recovery_until > NOW(3)) AS recovery_active FROM owner_security WHERE id = 1 FOR UPDATE');
    const state = rows[0];
    if (state.enrolled_once && !state.recovery_active) throw new Error('Owner passkey is already enrolled');
    await connection.query('INSERT INTO owner_passkeys (credential_id, public_key, sign_count, transports) VALUES (?, ?, ?, ?)', [
      credential.id, Buffer.from(credential.publicKey), credential.counter, JSON.stringify(credential.transports ?? []),
    ]);
    await connection.query('UPDATE owner_security SET enrolled_once = TRUE, recovery_hash = ?, recovery_id = ?, recovery_until = NULL WHERE id = 1', [recoveryHash, recoveryId]);
    await connection.query('INSERT INTO owner_audit (action) VALUES (?)', ['passkey_enrolled']);
    requirePasskey();
    await connection.commit();
    return { recoveryKey, recoveryId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}

export async function updateOwnerCounter(credential: WebAuthnCredential, newCounter: number) {
  const [result] = await database().query<ResultSetHeader>(
    'UPDATE owner_passkeys SET sign_count = ?, last_used_at = NOW(3) WHERE credential_id = ? AND sign_count = ?',
    [newCounter, credential.id, credential.counter],
  );
  if (result.affectedRows !== 1) throw new Error('Passkey counter changed during authentication');
  await database().query('INSERT INTO owner_audit (action) VALUES (?)', ['passkey_sign_in']);
}

export async function recordOwnerAudit(action: string) {
  await database().query('INSERT INTO owner_audit (action) VALUES (?)', [action]);
}
