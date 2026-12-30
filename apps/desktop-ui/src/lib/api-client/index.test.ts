import { afterEach, expect, test, vi } from 'vitest';
import { request } from './index';
import { useAuthStore } from '@/store/authStore';

const reply = (status: number) => vi.stubGlobal('fetch', async () => new Response('', { status }));
const signIn = () => useAuthStore.setState({ token: 'current', isAuthenticated: true });

afterEach(() => vi.unstubAllGlobals());

test('401 for the current token signs out', async () => {
  signIn();
  reply(401);
  await expect(request('/x', {}, 'current')).rejects.toThrow();
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
});

test.each([
  ['an old token', 401, 'old'],
  ['a server error', 500, 'current'],
  ['a failed login', 401, null],
])('%s keeps the session', async (_name, status, token) => {
  signIn();
  reply(status);
  await expect(request('/x', {}, token)).rejects.toThrow();
  expect(useAuthStore.getState().isAuthenticated).toBe(true);
});
