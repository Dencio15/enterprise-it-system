import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

export interface AddTableConfig {
  name: string;
  slotCount: number;
  orientation: 'horizontal' | 'vertical';
  color: string;
}

interface Props {
  onAdd: (config: AddTableConfig) => void;
  onCancel: () => void;
}

const COLORS = [
  { hex: '#1e3a5f', label: 'Blue' },
  { hex: '#1a3a2a', label: 'Green' },
  { hex: '#3a1a1a', label: 'Red' },
  { hex: '#2d2a14', label: 'Amber' },
  { hex: '#1a1a3a', label: 'Purple' },
  { hex: '#1e293b', label: 'Slate' },
];

export function AddTableDialog({ onAdd, onCancel }: Props) {
  const [name, setName]               = useState('New Table');
  const [slotCount, setSlotCount]     = useState(1);
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [color, setColor]             = useState(COLORS[0].hex);

  function handleAdd() {
    if (!name.trim()) return;
    onAdd({ name: name.trim(), slotCount, orientation, color });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Table</DialogTitle>
          <DialogDescription>Configure a new table for the floor plan.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Name */}
          <div className="space-y-1.5">
            <Label className="text-xs">Table name</Label>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
              className="text-xs"
              placeholder="e.g. Server Room A"
            />
          </div>

          {/* Slot count */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Slots</Label>
              <span className="text-xs font-mono text-foreground bg-muted px-2 py-0.5 rounded">{slotCount}</span>
            </div>
            <input
              type="range" min={1} max={10} value={slotCount}
              onChange={(e) => setSlotCount(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
            <div className="flex justify-between text-[9px] text-slate-600">
              <span>1</span><span>5</span><span>10</span>
            </div>
          </div>

          {/* Orientation */}
          <div className="space-y-1.5">
            <Label className="text-xs">Orientation</Label>
            <div className="flex gap-2">
              {(['horizontal', 'vertical'] as const).map((o) => (
                <button
                  key={o}
                  onClick={() => setOrientation(o)}
                  className={`flex-1 py-1.5 text-xs rounded-lg border transition-colors capitalize ${
                    orientation === o
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                      : 'border-border text-muted-foreground hover:border-border/80 hover:text-foreground'
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div className="space-y-1.5">
            <Label className="text-xs">Color</Label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c.hex}
                  onClick={() => setColor(c.hex)}
                  title={c.label}
                  className={`w-8 h-8 rounded-lg border-2 transition-all ${
                    color === c.hex ? 'border-blue-400 scale-110' : 'border-transparent hover:border-slate-500'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
          <Button size="sm" onClick={handleAdd} disabled={!name.trim()}>Add Table</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
