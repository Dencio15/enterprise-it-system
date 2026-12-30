import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { API_BASE, ApiError, request } from '@/lib/api-client';
import { permissionsFor } from '@/lib/permissions';
import { useAuthStore, type Session } from '@/store/authStore';
import { useMachineStore } from '@/store/machineStore';
import { useTaskStore } from '@/store/taskStore';

type State = Pick<Session, 'userId' | 'role' | 'username' | 'idleUntil'>;
const logoutKey = 'enterprise-it-logged-out:' + API_BASE;
const cookiePost = (): RequestInit => ({
  method: 'POST', credentials: 'include', headers: { 'X-Enterprise-Session': '1' },
  signal: AbortSignal.timeout(10000),
});

export function acceptSession(session: Session) {
  if (!session.token || !session.userId || !permissionsFor(session.role).pages.length ||
      !(Date.parse(session.expiresAt) > Date.now()) || !(Date.parse(session.idleUntil) > Date.now()))
    throw new Error('Invalid or expired session.');
  try { localStorage.removeItem(logoutKey); } catch { /* Optional offline sign-out marker. */ }
  useAuthStore.getState().login(session);
}

export async function signOut() {
  const { token, logout } = useAuthStore.getState();
  try { localStorage.setItem(logoutKey, '1'); } catch { /* Storage disabled. */ }
  logout();
  try {
    await request<void>('/api/auth/logout', cookiePost(), token);
  } catch {
    toast.error('Signed out locally. Server sign-out could not be confirmed.');
  }
}

export async function restoreSession(signal: AbortSignal) {
  try { if (localStorage.getItem(logoutKey)) return; } catch { /* No persisted state. */ }
  const session = await request<Session>('/api/auth/refresh', {
    ...cookiePost(), signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!signal.aborted && !useAuthStore.getState().token) acceptSession(session);
}

export function useSession() {
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    const controller = new AbortController();
    const unsubscribe = useAuthStore.subscribe((now, previous) => {
      if (previous.userId && (now.userId !== previous.userId || previous.role !== now.role)) {
        qc.clear();
        useMachineStore.getState().setHubConnection(null);
        useTaskStore.setState({ recentResults: [] });
        toast.dismiss();
      }
    });
    void restoreSession(controller.signal).catch((e) => {
      if (!controller.signal.aborted && !(e instanceof ApiError && e.status === 401))
        toast.error('Session check unavailable. Sign in or reload to retry.');
    }).finally(() => { if (!controller.signal.aborted) setReady(true); });
    return () => { controller.abort(); unsubscribe(); };
  }, [qc]);

  useEffect(() => {
    if (!token) return;
    let stopped = false;
    let busy = false;
    let active = false;
    let lastCheck = Date.now();
    const current = () => !stopped && useAuthStore.getState().token === token;
    const check = async () => {
      if (!current()) return;
      const state = useAuthStore.getState();
      const now = Date.now();
      if (now >= Date.parse(state.idleUntil!) || now >= Date.parse(state.expiresAt!)) {
        void signOut();
        toast.error('Session expired. Sign in again.');
        return;
      }
      const nearIdle = active && now - lastCheck >= 1000 && Date.parse(state.idleUntil!) - now <= 15000;
      if (busy || (!nearIdle && now - lastCheck < 15000)) return;
      busy = true;
      lastCheck = now;
      const touch = active;
      active = false;
      try {
        const next = await request<State>(touch ? '/api/auth/activity' : '/api/auth/session',
          touch ? cookiePost() : { signal: AbortSignal.timeout(10000) }, token);
        if (!current()) return;
        if (next.userId !== state.userId || next.role !== state.role) {
          state.logout();
          return;
        }
        useAuthStore.setState({ idleUntil: next.idleUntil, username: next.username });
        if (Date.parse(state.expiresAt!) - now <= 60000) {
          const renewed = await request<Session>('/api/auth/refresh', cookiePost());
          if (!current()) return;
          if (renewed.userId !== state.userId || renewed.role !== state.role) state.logout();
          else acceptSession(renewed);
        }
      } catch (e) {
        if (current() && e instanceof ApiError && e.status === 401) {
          state.logout();
          toast.error('Session ended. Sign in again.');
        } else if (touch && current()) active = true;
      } finally { busy = false; }
    };
    const activity = () => { active = true; void check(); };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'pointermove'];
    events.forEach((name) => window.addEventListener(name, activity, { passive: true }));
    window.addEventListener('focus', check);
    const timer = window.setInterval(check, 1000);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener('focus', check);
      events.forEach((name) => window.removeEventListener(name, activity));
    };
  }, [token]);
  return ready;
}
