import { useEffect, useRef, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** Parts every page with a table shares, so they all look the same. */

export function PageHeader({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-lg font-semibold text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
      </div>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder: string; label: string }) {
  return (
    <div className="relative w-full max-w-xs">
      <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className="pl-8 text-xs" />
    </div>
  );
}

/**
 * Always as tall as a full page of 8 rows, so the page buttons below never jump. Columns keep their width too:
 * give each <TableHead> a w-[..%], long text is cut with "…". `tall` is for rows with two lines.
 */
export function TableCard({ tall, children }: { tall?: boolean; children: ReactNode }) {
  return (
    <div className={cn('bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10 [&_table]:table-fixed [&_table]:min-w-[46rem] [&_td]:truncate',
      tall ? 'min-h-[33.1rem] [&_tbody_tr]:h-[61px]' : 'min-h-[29.1rem] [&_tbody_tr]:h-[53px]')}>
      {children}
    </div>
  );
}

export const TH = 'px-4 py-3 text-xs uppercase tracking-wider';

/** Opens the "add" dialog when the address ends in ?new=1, like from the quick buttons on the dashboard. */
export function useOpenFromLink(open: () => void) {
  const [params, setParams] = useSearchParams();
  const wanted = params.has('new');
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    if (!wanted) return;
    latest.current();
    setParams((prev) => { prev.delete('new'); return prev; }, { replace: true });
  }, [wanted, setParams]);
}
