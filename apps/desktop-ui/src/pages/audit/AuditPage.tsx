import { AuditDialog } from '@/features/audit/AuditDialog';
import { detailPairs, words } from '@/features/audit/auditText';
import type { AuditLogDto } from '@enterprise-it/shared';
import { PageHeader, SearchBox, TableCard, TH } from '@/components/ListPage';
import { Pagination } from '@/components/Pagination';
import { LoadingState, ErrorState } from '@/components/PageState';
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAuditLog } from '@/features/audit/useAuditLog';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function AuditPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AuditLogDto | null>(null);
  const { data, isLoading, isLoadingError: isError, error, isFetching, refetch } = useAuditLog(page, search.trim());

  return (
    <div>
      <PageHeader title="Audit log" description="Who changed what, and when. Click a row for the details">
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} /> Refresh
        </Button>
      </PageHeader>

      <div className="mb-4"><SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search action or user…" label="Search audit log" /></div>

      {isLoading ? <LoadingState what="the audit log" />
        : isError ? <ErrorState what="the audit log" error={error} onRetry={refetch} />
        : (
          <>
            <TableCard>
              <Table>
                <TableHeader><TableRow>
                  <TableHead className={`${TH} w-[26%]`}>What</TableHead><TableHead className={`${TH} w-[16%]`}>Who</TableHead>
                  <TableHead className={`${TH} w-[36%]`}>Details</TableHead><TableHead className={`${TH} w-[22%]`}>When</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {data!.items.length === 0 && <TableRow><TableCell colSpan={4} className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing found.</TableCell></TableRow>}
                  {data!.items.map((l) => (
                    <TableRow key={l.id} onClick={() => setSelected(l)} tabIndex={0} aria-label={`Open ${words(l.action)}`}
                      onKeyDown={(e) => { if (e.key === 'Enter') setSelected(l); }} className="cursor-pointer outline-none focus-visible:bg-muted">
                      <TableCell className="px-4 py-3 text-foreground font-medium">{words(l.action)}</TableCell>
                      <TableCell className="px-4 py-3 text-muted-foreground">{l.username ?? 'System'}</TableCell>
                      <TableCell className="px-4 py-3 text-xs text-muted-foreground max-w-xs truncate">{detailPairs(l.details).map(([, v]) => v).join(' · ') || '—'}</TableCell>
                      <TableCell className="px-4 py-3 text-xs text-muted-foreground">{new Date(l.performedAt).toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableCard>
            <Pagination page={page} total={data!.total} onPage={setPage} busy={isFetching} />
          </>
        )}
      {selected && <AuditDialog entry={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
