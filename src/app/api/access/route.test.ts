import { expect, it } from 'vitest';
import { POST, DELETE } from './route';

it('never verifies old visitor codes or sets a session cookie', async () => {
  const response = await POST();
  expect(response.status).toBe(410);
  expect(response.headers.get('set-cookie')).toBeNull();
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).not.toHaveProperty('code');
});

it('retires the old visitor logout endpoint', async () => {
  const response = await DELETE();
  expect(response.status).toBe(410);
  expect(response.headers.get('set-cookie')).toBeNull();
});
