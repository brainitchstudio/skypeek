import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

it('installs a verifier once without printing or storing the supplied code', () => {
  const directory = mkdtempSync(join(tmpdir(), 'sky-peek-code-cli-test-'));
  const code = 'A5'.repeat(96);
  const run = () => spawnSync(process.execPath, [resolve('scripts/set-owner-code.mjs')], {
    cwd: resolve('.'), input: code,
    env: { ...process.env, SKY_PEEK_DATA_DIR: directory, BETA_SESSION_SECRET: 's'.repeat(64) },
    encoding: 'utf8',
  });
  try {
    const first = run();
    expect(first.status).toBe(0);
    expect(first.stdout + first.stderr).not.toContain(code);
    const stored = readFileSync(join(directory, '.sky-peek-owner-code'), 'utf8');
    expect(stored).toMatch(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
    expect(stored).not.toContain(code);
    expect(run().status).not.toBe(0);
    rmSync(join(directory, '.sky-peek-owner-code'));
    writeFileSync(join(directory, '.sky-peek-passkey-required'), 'v1\n');
    expect(run().status).not.toBe(0);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
