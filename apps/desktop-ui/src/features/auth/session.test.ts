import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { acceptSession, restoreSession, signOut } from './session';
import { permissionsFor } from '@/lib/permissions';
import { useAuthStore, type Session } from '@/store/authStore';

const session: Session = {
  token: 'fixture', userId: 'one', username: 'fixture', role: 'Viewer',
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
  idleUntil: new Date(Date.now() + 1800000).toISOString(),
};
const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => {
  useAuthStore.getState().logout();
  vi.unstubAllGlobals();
});

test('only the server response restores a session and the JWT stays out of storage', async () => {
  const fetch = vi.fn(async () => Response.json(session));
  vi.stubGlobal('fetch', fetch);
  await restoreSession(new AbortController().signal);
  expect(fetch).toHaveBeenCalledWith('/api/auth/refresh', expect.objectContaining({ credentials: 'include' }));
  expect(useAuthStore.getState().role).toBe('Viewer');
  expect(storage.size).toBe(0);
});

test('an aborted restore cannot overwrite a newer login', async () => {
  const controller = new AbortController();
  vi.stubGlobal('fetch', async () => Response.json(session));
  const restoring = restoreSession(controller.signal);
  controller.abort();
  acceptSession({ ...session, userId: 'two' });
  await restoring;
  expect(useAuthStore.getState().userId).toBe('two');
});

test('local logout prevents offline restoration even if the server was unavailable', async () => {
  const fetch = vi.fn(async () => { throw new Error('offline'); });
  vi.stubGlobal('fetch', fetch);
  acceptSession(session);
  await signOut();
  await restoreSession(new AbortController().signal);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
});

test('expired, idle and unrecognized sessions fail closed', () => {
  for (const change of [{ idleUntil: '2000-01-01' }, { expiresAt: 'invalid' }, { role: 'unknown' }])
    expect(() => acceptSession({ ...session, ...change } as Session)).toThrow();
  expect(useAuthStore.getState().token).toBeNull();
});

test('route and action permissions match the four roles', () => {
  expect(permissionsFor('HR')).toMatchObject({ pages: ['employees'], seesPay: true, canEdit: false, canEditPeople: true });
  expect(permissionsFor('Viewer')).toMatchObject({ seesPay: false, canEdit: false, canEditPeople: false });
  expect(permissionsFor('ITStaff')).toMatchObject({ seesPay: false, canEdit: true, canEditPeople: true });
  expect(permissionsFor('Admin')).toMatchObject({ seesPay: true, canEdit: true, isAdmin: true });
  for (const role of ['Viewer', 'ITStaff', 'HR', null] as const) {
    expect(permissionsFor(role).pages).not.toContain('users');
    expect(permissionsFor(role).pages).not.toContain('audit');
  }
});
