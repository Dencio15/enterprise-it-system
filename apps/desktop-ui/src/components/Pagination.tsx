import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const PAGE_SIZE = 8;

/** Cuts a list that is already loaded into pages. A new `resetKey`, like another search, starts at page 1 again. */
export function usePages<T>(rows: T[], resetKey: string) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey]);
  // Deleting the last row of the last page goes one page back
  const shown = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE_SIZE)));
  return { rows: rows.slice((shown - 1) * PAGE_SIZE, shown * PAGE_SIZE), pager: { page: shown, total: rows.length, onPage: setPage } };
}

export function Pagination({ page, total, onPage, busy }: { page: number; total: number; onPage: (page: number) => void; busy?: boolean }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 2);
  return (
    <nav aria-label="Pages" className="flex items-center justify-between px-1 mt-4">
      <p className="text-xs text-muted-foreground">Showing {Math.max(0, Math.min(PAGE_SIZE, total - (page - 1) * PAGE_SIZE))} of {total} &middot; page {page} of {pages}</p>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Previous page" onClick={() => onPage(page - 1)} disabled={page <= 1 || busy}>
          <ChevronLeft size={14} />
        </Button>
        {numbers.map((p, i) => (
          <span key={p} className="flex items-center gap-1">
            {i > 0 && p - numbers[i - 1] > 1 && <span className="px-1 text-xs text-muted-foreground">…</span>}
            <Button variant="ghost" size="icon" className={cn('h-7 w-7', p === page && 'bg-blue-600 text-white hover:bg-blue-500')}
              aria-label={`Page ${p}`} aria-current={p === page ? 'page' : undefined} onClick={() => onPage(p)} disabled={busy}>
              {p}
            </Button>
          </span>
        ))}
        <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Next page" onClick={() => onPage(page + 1)} disabled={page >= pages || busy}>
          <ChevronRight size={14} />
        </Button>
      </div>
    </nav>
  );
}
