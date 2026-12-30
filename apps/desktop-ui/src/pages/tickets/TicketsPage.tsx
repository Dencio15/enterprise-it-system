import { useState } from 'react';
import { LifeBuoy, Plus } from 'lucide-react';
import type { TicketDto, TicketStatus } from '@enterprise-it/shared';
import { PageHeader, SearchBox, TableCard, TH, useOpenFromLink } from '@/components/ListPage';
import { EmptyState, ErrorState, LoadingState } from '@/components/PageState';
import { Pagination } from '@/components/Pagination';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { NewTicketDialog, STATUS_NAMES, TicketDialog, TicketStatusBadge } from '@/features/tickets/TicketDialogs';
import { useTickets } from '@/features/tickets/useTickets';
import { usePermissions } from '@/lib/permissions';

export function TicketsPage() {
  const { canEdit, canReport, pages } = usePermissions();
  const isIT = pages.includes('machines');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TicketStatus | ''>('');
  const [search, setSearch] = useState('');
  const { data, isLoading, isLoadingError, error, refetch, isFetching } = useTickets(page, status, search.trim());
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<TicketDto | null>(null);
  useOpenFromLink(() => { if (canReport) setAdding(true); });
  const filtered = !!status || !!search.trim();
  const tickets = data?.items ?? [];

  return (
    <div>
      <PageHeader title={isIT ? 'Helpdesk' : 'My tickets'} description={isIT ? 'What people need help with. The ones who cannot work come first' : 'Tell IT when something does not work, and see how far they are'}>
        {canReport && <Button size="sm" onClick={() => setAdding(true)}><Plus size={13} /> New ticket</Button>}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder={isIT ? 'Search number, title, user or PC…' : 'Search number or title…'} label="Search tickets" />
        <div role="group" aria-label="Filter by status" className="flex gap-1">
          {(['', 'Open', 'InProgress', 'Resolved'] as const).map((s) => (
            <Button key={s} size="sm" variant={s === status ? 'secondary' : 'ghost'} aria-pressed={s === status} onClick={() => { setStatus(s); setPage(1); }}>{s ? STATUS_NAMES[s] : 'All'}</Button>
          ))}
        </div>
      </div>

      {isLoading ? <LoadingState what="tickets" /> : isLoadingError ? <ErrorState what="tickets" error={error} onRetry={refetch} />
        : tickets.length === 0 && !filtered ? <EmptyState icon={LifeBuoy} action={canReport && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus size={13} /> New ticket</Button>}>No tickets yet.</EmptyState> : (
          <>
            <TableCard>
              <Table>
                <TableHeader><TableRow>
                  <TableHead className={`${TH} w-[9%]`}>No.</TableHead><TableHead className={`${TH} w-[31%]`}>What is wrong</TableHead>
                  <TableHead className={`${TH} w-[18%]`}>{isIT ? 'From' : 'About'}</TableHead><TableHead className={`${TH} w-[14%]`}>PC</TableHead>
                  <TableHead className={`${TH} w-[14%]`}>Status</TableHead><TableHead className={`${TH} w-[14%]`}>Sent</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {tickets.length === 0 && <TableRow><TableCell colSpan={6} className="px-4 text-center text-sm text-muted-foreground">No tickets match.</TableCell></TableRow>}
                  {tickets.map((t) => (
                    <TableRow key={t.id} onClick={() => setSelected(t)} tabIndex={0} aria-label={`Open ticket ${t.number}`} onKeyDown={(e) => { if (e.key === 'Enter') setSelected(t); }} className="cursor-pointer outline-none focus-visible:bg-muted">
                      <TableCell className="px-4 font-mono text-xs text-muted-foreground">#{t.number}</TableCell>
                      <TableCell className="px-4 font-medium text-foreground">
                        {t.urgent && t.status !== 'Resolved' && <span title="Cannot work" className="inline-block w-2 h-2 mr-2 bg-red-400 rounded-full"><span className="sr-only">Cannot work. </span></span>}{t.title}
                      </TableCell>
                      <TableCell className="px-4 text-muted-foreground">{isIT ? t.createdByName : t.category}</TableCell>
                      <TableCell className="px-4 font-mono text-xs text-muted-foreground">{t.machineHostname ?? '—'}</TableCell>
                      <TableCell className="px-4"><TicketStatusBadge status={t.status} /></TableCell>
                      <TableCell className="px-4 text-xs text-muted-foreground">{new Date(t.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableCard>
            <Pagination page={page} total={data!.total} onPage={setPage} busy={isFetching} />
          </>
        )}

      {adding && <NewTicketDialog onClose={() => setAdding(false)} />}
      {selected && <TicketDialog ticket={selected} canSolve={canEdit} onClose={() => setSelected(null)} />}
    </div>
  );
}
