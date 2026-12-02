import { afterEach, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configDirectory, installedConfig, isInstalled } from './installation';
import { defaultHomeContent, validateHomeContent } from './homeContent';

afterEach(() => vi.unstubAllEnvs());

it('stores Hostinger setup outside the replaced deployment folder', () => {
  vi.stubEnv('SKY_PEEK_DATA_DIR', '');
  expect(configDirectory('/home/user/domains/skypeek.brainitch.studio/hbuilds/current/nodejs'))
    .toBe('/home/user/domains/skypeek.brainitch.studio/.sky-peek-data');
  expect(configDirectory('/home/user/domains/skypeek.brainitch.studio/hbuilds/versions/123/nodejs'))
    .toBe('/home/user/domains/skypeek.brainitch.studio/.sky-peek-data');
});

it('allows a private data location override for other hosts', () => {
  vi.stubEnv('SKY_PEEK_DATA_DIR', '/private/sky-peek');
  expect(configDirectory('/app')).toBe('/private/sky-peek');
});

it('reads existing v1 and new owner-only v2 installs', () => {
  const directory = mkdtempSync(join(tmpdir(), 'sky-peek-install-test-'));
  vi.stubEnv('SKY_PEEK_DATA_DIR', directory);
  vi.stubEnv('BETA_SESSION_SECRET', '');
  try {
    const path = join(directory, '.sky-peek-config.json');
    const base = { sessionSecret: 's'.repeat(64), adminCode: 'owner-code-at-least-twenty' };
    writeFileSync(path, JSON.stringify({ version: 1, accessHash: 'legacy-hash', ...base }));
    expect(installedConfig()?.version).toBe(1);
    writeFileSync(path, JSON.stringify({ version: 2, ...base }));
    expect(installedConfig()?.version).toBe(2);
    expect(isInstalled()).toBe(true);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

it('accepts complete homepage edits and rejects missing or oversized text', () => {
  expect(validateHomeContent(defaultHomeContent)).toEqual(defaultHomeContent);
  expect(validateHomeContent({ ...defaultHomeContent, headline: '' })).toBeNull();
  expect(validateHomeContent({ ...defaultHomeContent, forecast: 'x'.repeat(501) })).toBeNull();
});
