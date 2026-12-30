import type { TaskDto } from '@enterprise-it/shared';

const COLORS: Record<string, string> = {
  Completed: 'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
  Failed:    'bg-red-900/30 text-red-400 border-red-700/30',
  Running:   'bg-blue-900/30 text-blue-400 border-blue-700/30',
  Pending:   'bg-amber-900/30 text-amber-400 border-amber-700/30',
};

export function TaskStatusBadge({ status }: { status: string }) {
  return <span className={`inline-block px-2 py-0.5 text-xs font-medium border rounded-full shrink-0 ${COLORS[status] ?? 'bg-muted text-muted-foreground border-border'}`}>{status}</span>;
}

/** What the task carries besides its action. Only moves of PCs and items have this. */
export function taskPayload(task: TaskDto): { reason?: string; itemId?: string; itemName?: string } {
  try { return JSON.parse(task.payload ?? '{}') ?? {}; } catch { return {}; }
}

export const isOpen = (task: TaskDto) => task.status === 'Pending' || task.status === 'Running';
