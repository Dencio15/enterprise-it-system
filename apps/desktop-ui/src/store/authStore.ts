import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  token: string | null;
  userId: string | null;
  username: string | null;
  isAuthenticated: boolean;
  login: (token: string, username: string) => void;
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
      isAuthenticated: false,
      login: (token, username) =>
        set({ token, userId: parseJwtUserId(token), username, isAuthenticated: true }),
      logout: () =>
        set({ token: null, userId: null, username: null, isAuthenticated: false }),
      setUsername: (username) => set({ username }),
    }),
    { name: 'enterprise-it-auth' },
  ),
);
