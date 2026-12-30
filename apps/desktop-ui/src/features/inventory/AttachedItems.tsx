import { useState } from 'react';
import { Package, Plus, Unplug } from 'lucide-react';
import { toast } from 'sonner';
import type { InventoryItem, Machine, TaskDto } from '@enterprise-it/shared';
import { SearchBox } from '@/components/ListPage';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ReasonDialog } from '@/features/canvas/ReasonDialog';
import { isOpen, taskPayload } from '@/features/tasks/taskInfo';
import { KIT, kindOf } from './kit';
import { useInventory, useMoveInventory } from './useInventory';

/** What stands on this desk besides the PC. Changes are tasks, because someone has to carry the item. */
export function AttachedItems({ machine, machines, tasks, canEdit, onOpenTask }: {
  machine: Machine; machines: Machine[]; tasks: TaskDto[]; canEdit: boolean; onOpenTask: (task: TaskDto) => void;
}) {
  const { data: items = [], isLoading, isLoadingError } = useInventory();
  const move = useMoveInventory();
  const [attaching, setAttaching] = useState(false);
  const [detaching, setDetaching] = useState<InventoryItem | null>(null);

  const here = items.filter((i) => i.assignedMachineId === machine.id);
  const open = tasks.filter((t) => isOpen(t) && (t.action === 'attach' || t.action === 'detach'));
  const openFor = (id: string) => open.find((t) => taskPayload(t).itemId === id);
  const coming = open.filter((t) => t.action === 'attach');
  // Same count as the server: on its way in counts, on its way out does not
  const kinds = [...here.filter((i) => !openFor(i.id)), ...coming.flatMap((t) => items.find((i) => i.id === taskPayload(t).itemId) ?? [])].map(kindOf);
  const used = (kind: string) => kinds.filter((k) => k === kind).length;

  return (
    <section className="p-5 rounded-2xl bg-card ring-1 ring-foreground/10">
      <div className="flex items-center gap-2 mb-3">
        <Package size={14} className="text-muted-foreground" />
        <h2 className="flex-1 text-xs font-semibold tracking-wider uppercase text-muted-foreground">Attached items</h2>
        {canEdit && <Button size="sm" variant="outline" onClick={() => setAttaching(true)}><Plus size={13} /> Attach item</Button>}
      </div>

      <ul aria-label="Workstation kit" className="flex flex-wrap gap-2 mb-3">
        {KIT.map(({ kind, label, max, icon: Icon }) => (
          <li key={kind} className={`flex items-center gap-1.5 px-2.5 py-1 text-xs border rounded-full ${used(kind) ? 'text-emerald-400 border-emerald-700/40 bg-emerald-900/20' : 'text-muted-foreground border-dashed border-border'}`}>
            <Icon size={13} /> {label} <span className="tabular-nums">{used(kind)}/{max}</span>
          </li>
        ))}
      </ul>

      {here.length + coming.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{isLoading ? 'Loading…' : isLoadingError ? 'Could not load the items.' : 'No monitor, mouse or other item is attached yet.'}</p>
      ) : (
        <ul className="divide-y divide-border">
          {here.map((item) => {
            const leaving = openFor(item.id);
            return (
              <li key={item.id} className="flex items-center gap-3 py-2.5 text-sm">
                <ItemText name={item.name} rest={[item.type, item.serialNumber]} />
                {leaving ? <OpenTask text="Being detached" onClick={() => onOpenTask(leaving)} />
                  : canEdit && <Button size="sm" variant="ghost" className="text-muted-foreground" aria-label={`Detach ${item.name} ${item.serialNumber ?? ''}`} onClick={() => setDetaching(item)}><Unplug size={13} /> Detach</Button>}
              </li>
            );
          })}
          {coming.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
              <ItemText name={taskPayload(t).itemName ?? 'Item'} rest={['Not here yet']} />
              <OpenTask text="Being attached" onClick={() => onOpenTask(t)} />
            </li>
          ))}
        </ul>
      )}

      {attaching && <AttachDialog machine={machine} machines={machines} items={items.filter((i) => i.assignedMachineId !== machine.id && !coming.some((t) => taskPayload(t).itemId === i.id))}
        full={(item) => { const kit = KIT.find((k) => k.kind === kindOf(item)); return !!kit && used(kit.kind) >= kit.max; }} onClose={() => setAttaching(false)} />}
      {detaching && (
        <ReasonDialog title={`Detach ${detaching.name}?`} action="Create task" placeholder="e.g. Broken, needs repair" onCancel={() => setDetaching(null)}
          onConfirm={async (reason) => {
            await move.mutateAsync({ id: detaching.id, machineId: null, reason });
            toast.success('Task created. The item is free once the task is complete.');
            setDetaching(null);
          }}>
          A task is created to take <b>{detaching.name}</b> away from <b>{machine.hostname}</b>. It stays listed here until someone marks the task complete.
        </ReasonDialog>
      )}
    </section>
  );
}

function ItemText({ name, rest }: { name: string; rest: (string | null)[] }) {
  return (
    <div className="flex-1 min-w-0">
      <p className="font-medium truncate text-foreground">{name}</p>
      <p className="text-xs truncate text-muted-foreground">{rest.filter(Boolean).join(' · ') || 'No details'}</p>
    </div>
  );
}

function OpenTask({ text, onClick }: { text: string; onClick: () => void }) {
  return <button onClick={onClick} className="px-2 py-0.5 text-xs border rounded-full bg-amber-900/30 text-amber-400 border-amber-700/30 hover:bg-amber-900/60 outline-none focus-visible:ring-2 focus-visible:ring-ring">{text}</button>;
}

function AttachDialog({ machine, machines, items, full, onClose }: { machine: Machine; machines: Machine[]; items: InventoryItem[]; full: (item: InventoryItem) => boolean; onClose: () => void }) {
  const move = useMoveInventory();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<InventoryItem | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const q = search.trim().toLowerCase();
  const pcOf = (item: InventoryItem) => machines.find((m) => m.id === item.assignedMachineId)?.hostname;
  // What fits first, then free items
  const rows = items.filter((i) => [i.name, i.type, i.serialNumber].some((v) => v?.toLowerCase().includes(q)))
    .sort((a, b) => Number(full(a)) - Number(full(b)) || Number(!!a.assignedMachineId) - Number(!!b.assignedMachineId));

  async function submit() {
    if (!picked || move.isPending) return;
    setError('');
    try {
      await move.mutateAsync({ id: picked.id, machineId: machine.id, reason: reason.trim() });
      toast.success('Task created. The item shows here once the task is complete.');
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'The task could not be created.'); }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !move.isPending) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Attach an item to {machine.hostname}</DialogTitle>
          <DialogDescription>A task is created. The item counts as attached once someone marks that task complete. A PC takes 2 monitors and 1 mouse, keyboard, headset and webcam.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search name, type or serial…" label="Search items" />
          <fieldset className="p-1 -m-1 overflow-y-auto max-h-60">
            <legend className="sr-only">Item</legend>
            {rows.length === 0 && <p className="py-6 text-sm text-center text-muted-foreground">{items.length ? 'No items match.' : 'There are no other items in the inventory.'}</p>}
            {rows.map((item) => (
              <label key={item.id} className="flex items-center gap-3 px-2 py-2 rounded-lg cursor-pointer hover:bg-muted has-[:disabled]:opacity-50 has-[:disabled]:cursor-not-allowed has-[:checked]:bg-blue-600/20 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                <input type="radio" name="item" className="accent-blue-500" disabled={full(item)} checked={picked?.id === item.id} onChange={() => setPicked(item)} />
                <ItemText name={item.name} rest={[item.type, item.serialNumber]} />
                <span className={`text-xs shrink-0 ${item.assignedMachineId ? 'text-amber-400' : 'text-emerald-400'}`}>{full(item) ? 'No room' : item.assignedMachineId ? `On ${pcOf(item) ?? 'another PC'}` : 'Free'}</span>
              </label>
            ))}
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="attach-reason" className="text-xs">Reason (optional)</Label>
            <Input id="attach-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Second screen for design work" />
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <DialogFooter>
            <Button type="button" size="sm" variant="ghost" disabled={move.isPending} onClick={onClose}>Cancel</Button>
            <Button type="submit" size="sm" disabled={!picked || move.isPending}>{move.isPending ? 'Creating…' : 'Create task'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
