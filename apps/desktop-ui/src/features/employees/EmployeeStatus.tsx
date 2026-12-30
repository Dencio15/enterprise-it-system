import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export function EmployeeStatus({ status, isActive }: { status: string; isActive: boolean }) {
  if (!isActive) {
    return (
      <Badge className="bg-red-900/30 text-red-400 border border-red-700/30 rounded-full h-auto capitalize">
        Inactive
      </Badge>
    );
  }
  const colors: Record<string, string> = {
    active:    'bg-emerald-900/30 text-emerald-400 border-emerald-700/30',
    inactive:  'bg-red-900/30 text-red-400 border-red-700/30',
    suspended: 'bg-amber-900/30 text-amber-400 border-amber-700/30',
  };
  return (
    <Badge className={cn('rounded-full border capitalize h-auto', colors[status?.toLowerCase()] ?? 'bg-muted text-muted-foreground border-border')}>
      {status}
    </Badge>
  );
}
