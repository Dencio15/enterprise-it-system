import { LoadingState, ErrorState } from '@/components/PageState';
import { useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { AUDIT_PAGE_SIZE, useAuditLog } from '@/features/audit/useAuditLog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const HEAD = 'px-4 py-3 text-xs uppercase tracking-wider';

/** "Machine.KeyReset" and "PasswordChanged" both become readable words. */
const words = (action: string) => action.replace(/\./g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());

/** Details are JSON: either one text or an object. */
function details(json: string | null): string {
  if (!json) return '';
  try {
    const value: unknown = JSON.parse(json);
    return value && typeof value === 'object' ? Object.entries(value).map(([k, v]) => `${k}=${v}`).join(' ') : String(value);
  } catch { return json; }
}

export function AuditPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const { data, isLoading, isLoadingError: isError, error, isFetching, refetch } = useAuditLog(page, search.trim());
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / AUDIT_PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Audit Log</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Who changed what, newest first</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>

      <div className="relative max-w-xs">
        <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search action or user…" aria-label="Search audit log" className="pl-8 text-xs" />
      </div>

      {isLoading ? <LoadingState what="the audit log" />
        : isError ? <ErrorState what="the audit log" error={error} onRetry={refetch} />
        : (
          <>
            <div className="bg-card rounded-xl overflow-hidden ring-1 ring-foreground/10">
              <Table>
                <TableHeader><TableRow>
                  <TableHead className={HEAD}>When</TableHead><TableHead className={HEAD}>Who</TableHead>
                  <TableHead className={HEAD}>What</TableHead><TableHead className={HEAD}>Details</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {data!.items.length === 0 && <TableRow><TableCell colSpan={4} className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing found.</TableCell></TableRow>}
                  {data!.items.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{new Date(l.performedAt).toLocaleString()}</TableCell>
                      <TableCell className="px-4 py-2.5">{l.username ?? <span className="text-muted-foreground">System</span>}</TableCell>
                      <TableCell className="px-4 py-2.5 font-medium">{words(l.action)}</TableCell>
                      <TableCell className="px-4 py-2.5 text-xs text-muted-foreground max-w-md truncate" title={details(l.details)}>{details(l.details)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Page {page} of {pages} · {data!.total} entries</span>
              <span className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</Button>
                <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Older</Button>
              </span>
            </div>
          </>
        )}
    </div>
  );
}
