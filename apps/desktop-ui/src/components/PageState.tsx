import type { ReactNode } from 'react';
import { AlertCircle, RefreshCw, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

const BOX = 'flex flex-col items-center justify-center gap-3 py-20 text-sm text-center text-muted-foreground';

export function LoadingState({ what }: { what: string }) {
  return <div role="status" className={BOX}><RefreshCw size={18} className="motion-safe:animate-spin" /> Loading {what}…</div>;
}

export function ErrorState({ what, error, onRetry }: { what: string; error?: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className={BOX}>
      <AlertCircle size={28} className="text-red-400" />
      <div>
        <p className="text-foreground">Could not load {what}.</p>
        <p className="mt-1 text-xs">{error instanceof Error ? error.message : 'Try again in a moment.'}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>
    </div>
  );
}

export function EmptyState({ icon: Icon, children, action }: { icon: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return <div className={BOX}><Icon size={28} className="text-muted-foreground/50" /><p>{children}</p>{action}</div>;
}
