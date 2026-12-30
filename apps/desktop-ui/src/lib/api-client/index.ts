import { toast } from 'sonner';
import { useAuthStore } from '@/store/authStore';

/** The installed app has no dev server in front of it that passes /api on, so it has to know the address. */
export const IS_INSTALLED_APP = import.meta.env.PROD && typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const SERVER_KEY = 'enterprise-it-server';

const API_BASE: string = (IS_INSTALLED_APP && localStorage.getItem(SERVER_KEY))
  || import.meta.env.VITE_API_URL
  || (IS_INSTALLED_APP ? 'http://localhost:5064' : '');

/** Reloads, because live connections were opened with the old address. */
export function setServerAddress(address: string) {
  localStorage.setItem(SERVER_KEY, new URL(address).origin);
  window.location.reload();
}

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Signs out when the API rejects the token we are still using; the router then shows the login page. */
function handleUnauthorized(status: number, token?: string | null) {
  // A late reply to an old token must not end a newer session
  if (status !== 401 || !token || useAuthStore.getState().token !== token) return;
  useAuthStore.getState().logout();
  toast.error('Your session expired. Please sign in again.');
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
    .catch(() => { throw new ApiError(0, 'The server did not answer. Check that it is running.'); });

  if (!res.ok) {
    handleUnauthorized(res.status, token);
    const body = await res.text().catch(() => '');
    let message = res.status === 403 ? 'Your role does not allow this.'
      : res.status >= 500 ? 'The server had a problem or did not answer. Try again in a moment.'
      : body || res.statusText;
    try { message = JSON.parse(body).error ?? message; } catch { /* not JSON */ }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export { API_BASE, ApiError, handleUnauthorized, request };
