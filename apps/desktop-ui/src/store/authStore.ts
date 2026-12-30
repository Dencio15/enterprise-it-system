import { create } from 'zustand';
import type { Role } from '@enterprise-it/shared';

export interface Session {
  token: string;
  userId: string;
  username: string;
  role: Role;
  expiresAt: string;
  idleUntil: string;
}

const empty = { token: null, userId: null, username: null, role: null, expiresAt: null, idleUntil: null, isAuthenticated: false };
type AuthState = { [K in keyof Session]: Session[K] | null } & {
  isAuthenticated: boolean;
  login: (session: Session) => void;
  logout: () => void;
  setUsername: (username: string) => void;
};

// Discard older clients' persisted credentials without hydrating untrusted identity or roles.
try { localStorage.removeItem('enterprise-it-auth'); } catch { /* Storage may be disabled. */ }

export const useAuthStore = create<AuthState>()((set) => ({
  ...empty,
  login: ({ token, userId, username, role, expiresAt, idleUntil }) =>
    set({ token, userId, username, role, expiresAt, idleUntil, isAuthenticated: true }),
  logout: () => set(empty),
  setUsername: (username) => set({ username }),
}));
