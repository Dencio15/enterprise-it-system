import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Role } from '@enterprise-it/shared';

interface AuthState {
  token: string | null;
  userId: string | null;
  username: string | null;
  role: Role | null;
  isAuthenticated: boolean;
  login: (token: string, username: string, role: Role) => void;
  logout: () => void;
  setUsername: (username: string) => void;
}

function parseJwtUserId(token: string): string | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return (payload.sub as string) ?? null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      userId: null,
      username: null,
      role: null,
      isAuthenticated: false,
      login: (token, username, role) =>
        set({ token, userId: parseJwtUserId(token), username, role, isAuthenticated: true }),
      logout: () =>
        set({ token: null, userId: null, username: null, role: null, isAuthenticated: false }),
      setUsername: (username) => set({ username }),
    }),
    // Version 1 added the role; older sessions are dropped, so people sign in once more
    { name: 'enterprise-it-auth', version: 1 },
  ),
);
