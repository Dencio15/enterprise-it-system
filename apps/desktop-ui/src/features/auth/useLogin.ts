import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { request, ApiError } from '@/lib/api-client';
import type { Role } from '@enterprise-it/shared';
import { useAuthStore } from '@/store/authStore';

interface LoginResponse {
  token: string;
  expiresAt: string;
  username: string;
  role: Role;
}

export function useLogin() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();
  const qc = useQueryClient();

  async function submit(username: string, password: string) {
    setIsLoading(true);
    setError(null);

    try {
      const data = await request<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      // Nothing the last user loaded may show up for this one
      qc.clear();
      login(data.token, data.username, data.role);
      navigate('/machines', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('Invalid username or password.');
      } else {
        setError('Unable to reach the server. Is the API running?');
      }
    } finally {
      setIsLoading(false);
    }
  }

  return { submit, isLoading, error };
}
