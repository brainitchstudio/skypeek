import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { configDirectory } from './installation';

const path = () => join(configDirectory(), '.sky-peek-passkey-required');

/** A durable local marker prevents a database reset from reopening owner-code login. */
export function passkeyRequired() {
  try { return statSync(path()).isFile(); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

export function requirePasskey() {
  mkdirSync(configDirectory(), { recursive: true, mode: 0o700 });
  try { writeFileSync(path(), 'v1\n', { flag: 'wx', mode: 0o600 }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
}
