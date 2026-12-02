import { createHash } from 'node:crypto';
import { accessSync, constants, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const stage = process.argv[2];
if (!['setup', 'launch'].includes(stage) || process.argv.length !== 3) {
  process.stderr.write('Usage: npm run release:check -- setup|launch\n');
  process.exit(2);
}

let failed = false;
function check(name, condition, help) {
  process.stdout.write(`${condition ? 'PASS' : 'FAIL'} ${name}${condition || !help ? '' : ` — ${help}`}\n`);
  if (!condition) failed = true;
}

const cwd = process.cwd();
const marker = `${sep}hbuilds${sep}`;
const position = cwd.indexOf(marker);
const dataDirectory = process.env.SKY_PEEK_DATA_DIR ? resolve(process.env.SKY_PEEK_DATA_DIR)
  : position < 0 ? cwd : join(cwd.slice(0, position), '.sky-peek-data');
check('Persistent private data path', Boolean(process.env.SKY_PEEK_DATA_DIR || position >= 0),
  'Set SKY_PEEK_DATA_DIR to a persistent directory outside replaced deployments.');
let writable = false;
try {
  writable = statSync(dataDirectory).isDirectory();
  accessSync(dataDirectory, constants.R_OK | constants.W_OK);
} catch { writable = false; }
check('Private data directory exists and is writable', writable,
  'Create the persistent private directory and grant the Node app access.');

let config;
try { config = JSON.parse(readFileSync(join(dataDirectory, '.sky-peek-config.json'), 'utf8')); }
catch { config = null; }
const sessionSecret = config?.sessionSecret ?? process.env.BETA_SESSION_SECRET ?? '';
check('Owner session secret configured', typeof sessionSecret === 'string' && sessionSecret.length >= 32,
  'Keep the existing BETA_SESSION_SECRET or installed private config.');
if (stage === 'setup') {
  const ownerCode = existsSync(join(dataDirectory, '.sky-peek-owner-code'))
    || Boolean(config?.adminCode || process.env.BETA_ADMIN_CODE);
  check('Bootstrap owner code configured', ownerCode,
    'Run npm run owner:code once or configure the existing owner code.');
}

let originValid = false;
try {
  const value = process.env.SKY_PEEK_PUBLIC_ORIGIN ?? '';
  const url = new URL(value);
  originValid = url.protocol === 'https:' && url.origin === value && !url.username && !url.password;
} catch { /* An unset or malformed origin cannot be used for passkeys. */ }
check('Exact HTTPS passkey origin configured', originValid, 'Set SKY_PEEK_PUBLIC_ORIGIN to the public HTTPS origin.');

const connectionLimit = Number(process.env.SKY_PEEK_DB_CONNECTION_LIMIT ?? 2);
check('Database connection limit is valid', Number.isInteger(connectionLimit) && connectionLimit >= 1 && connectionLimit <= 10,
  'Use 1–10, starting with 2 until the actual Hostinger allowance is confirmed.');
for (const [name, fallback] of [['SKY_PEEK_RAW_EVENT_DAYS', 30], ['SKY_PEEK_SUMMARY_DAYS', 90]]) {
  const days = Number(process.env[name] ?? fallback);
  check(`${name} is valid`, Number.isInteger(days) && days >= 7 && days <= 365, 'Use 7–365 days.');
}

const uri = process.env.SKY_PEEK_DATABASE_URL;
check('MySQL URL configured', Boolean(uri), 'Set SKY_PEEK_DATABASE_URL privately on the host.');
if (uri) {
  let connection;
  try {
    connection = await mysql.createConnection({ uri, connectTimeout: 5000 });
    const [rows] = await connection.query('SELECT version, checksum FROM schema_migrations');
    const applied = new Map(rows.map(row => [row.version, row.checksum]));
    const migrations = fileURLToPath(new URL('../migrations/', import.meta.url));
    for (const name of readdirSync(migrations).filter(file => /^\d+_[a-z0-9_]+\.sql$/.test(file)).sort()) {
      const checksum = createHash('sha256').update(readFileSync(join(migrations, name), 'utf8')).digest('hex');
      check(`Migration ${name}`, applied.get(name) === checksum, 'Run npm run db:migrate before deploying the app.');
    }
    if (stage === 'launch') {
      const [security] = await connection.query('SELECT enrolled_once, recovery_hash FROM owner_security WHERE id = 1');
      const [credentials] = await connection.query('SELECT COUNT(*) AS count FROM owner_passkeys');
      check('Owner passkey enrolled with recovery verifier', Boolean(security[0]?.enrolled_once && security[0]?.recovery_hash),
        'Sign in at /admin, enroll a passkey, and save the recovery key.');
      check('Owner passkey credential exists', Number(credentials[0]?.count) > 0,
        'Complete passkey enrollment before opening public access.');
    }
  } catch {
    check('MySQL connection and schema', false, 'Check connectivity and run npm run db:migrate.');
  } finally { if (connection) await connection.end(); }
}
if (stage === 'launch') {
  check('Passkey-required marker persists', existsSync(join(dataDirectory, '.sky-peek-passkey-required')),
    'Preserve the private directory created during passkey enrollment.');
}

process.stdout.write(`Public launch flag: ${process.env.SKY_PEEK_PUBLIC_LAUNCH === '1' ? 'on' : 'off'}\n`);
process.stdout.write(failed ? 'Release preflight failed.\n' : 'Release preflight passed.\n');
process.exitCode = failed ? 1 : 0;
