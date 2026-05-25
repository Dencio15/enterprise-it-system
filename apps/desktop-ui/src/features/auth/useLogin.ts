import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { request, ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';

interface LoginResponse {
  token: string;
  expiresAt: string;
  username: string;
}

export function useLogin() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();

  async function submit(username: string, password: string) {
    setIsLoading(true);
    setError(null);

    try {
      const data = await request<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      login(data.token, data.username);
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
