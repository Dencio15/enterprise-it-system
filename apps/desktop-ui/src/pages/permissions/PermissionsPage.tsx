import { Check, Eye, Minus, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Role } from '@enterprise-it/shared';
import { PageHeader, TH } from '@/components/ListPage';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useUsers } from '@/features/users/useUsers';
import { ACCESS, ROLE_NAMES, type Access } from '@/lib/permissions';

const ABOUT: Record<Role, string> = {
  Admin: 'Everything', HR: 'Employees and pay', ITStaff: 'PCs, items, tickets and forms', Viewer: 'Looks, changes nothing', Agent: 'Only their own tickets',
};
const LEVELS: Record<Access, { text: string; icon: typeof Check; color: string }> = {
  change: { text: 'Can change', icon: Check, color: 'text-emerald-400' }, look: { text: 'Can look', icon: Eye, color: 'text-blue-400' },
  own: { text: 'Only own', icon: UserRound, color: 'text-amber-400' }, none: { text: 'No access', icon: Minus, color: 'text-muted-foreground/60' },
};
const ROLES = Object.keys(ROLE_NAMES) as Role[];

export function PermissionsPage() {
  const { data: users } = useUsers();
  return (
    <div>
      <PageHeader title="Permissions" description="What each role may do. Give someone another role on the Users page">
        <Button asChild size="sm"><Link to="/users">Go to users</Link></Button>
      </PageHeader>

      <ul className="grid grid-cols-2 gap-4 mb-4 lg:grid-cols-5">
        {ROLES.map((r) => {
          const n = users?.filter((u) => u.role === r && u.isActive).length;
          return (
            <li key={r} className="p-4 rounded-2xl bg-card ring-1 ring-foreground/10">
              <p className="font-medium text-foreground">{ROLE_NAMES[r]}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{ABOUT[r]}</p>
              <p className="mt-3 text-xs text-muted-foreground"><span className="mr-1 text-lg font-semibold text-foreground">{n ?? '—'}</span>{n === 1 ? 'person' : 'people'}</p>
            </li>
          );
        })}
      </ul>

      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 [&_table]:table-fixed [&_table]:min-w-[52rem]">
        <Table>
          <TableHeader><TableRow><TableHead className={`${TH} w-[30%]`}>Area</TableHead>{ROLES.map((r) => <TableHead key={r} className={TH}>{ROLE_NAMES[r]}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {ACCESS.map(({ area, roles }) => (
              <TableRow key={area}>
                <TableCell className="px-4 py-3 font-medium text-foreground">{area}</TableCell>
                {ROLES.map((r) => { const { text, icon: Icon, color } = LEVELS[roles[r]]; return <TableCell key={r} className={`px-4 py-3 text-xs ${color}`}><span className="flex items-center gap-1.5"><Icon size={13} /> {text}</span></TableCell>; })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">These rules are built into the server, so nobody can get around them in the app. A new role works after the person signs in again.</p>
    </div>
  );
}
