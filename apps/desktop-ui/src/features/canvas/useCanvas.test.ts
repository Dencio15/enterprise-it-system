import { QueryClient } from '@tanstack/react-query';
import { beforeEach, expect, test, vi } from 'vitest';
import { toast } from 'sonner';
import { ApiError, request } from '@/lib/api-client';
import { useCanvasSaver } from './useCanvas';

const client = new QueryClient();
vi.mock('@tanstack/react-query', async (original) => ({
  ...await original<typeof import('@tanstack/react-query')>(), useQueryClient: () => client,
}));
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useCallback: (fn: unknown) => fn, useRef: (current: unknown) => ({ current }),
}));
vi.mock('@/lib/api-client', async (original) => ({
  ...await original<typeof import('@/lib/api-client')>(), request: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const base = { id: '1', floor: 1, department: 'Test', layoutJson: 'before', updatedAt: 'v1' };
beforeEach(() => {
  vi.resetAllMocks();
  client.clear();
  client.setQueryData(['canvas'], [base]);
});

test('a refresh cannot lend its newer timestamp to an old edit', async () => {
  const fresh = { ...base, updatedAt: 'v2', layoutJson: 'other writer' };
  client.setQueryData(['canvas'], [fresh]);
  await useCanvasSaver()(base, 'stale');
  expect(request).not.toHaveBeenCalled();
  expect(client.getQueryData(['canvas'])).toEqual([fresh]);
  expect(toast.error).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
    action: expect.objectContaining({ label: 'Download draft' }),
  }));
});

test('queued edit uses the prior acknowledgement and rolls back only the rejected edit', async () => {
  const save = useCanvasSaver();
  const first = { ...base, updatedAt: 'v2', layoutJson: 'first' };
  vi.mocked(request).mockImplementationOnce(async () => {
    await save(base, 'second');
    return first;
  }).mockRejectedValueOnce(new ApiError(409, 'conflict'));
  await save(base, 'first');
  const versions = vi.mocked(request).mock.calls.map(([, opts]) => JSON.parse(String(opts?.body)).clientUpdatedAt);
  expect(versions).toEqual(['v1', 'v2']);
  expect(client.getQueryData(['canvas'])).toEqual([first]);
  expect(toast.error).toHaveBeenCalled();
});
