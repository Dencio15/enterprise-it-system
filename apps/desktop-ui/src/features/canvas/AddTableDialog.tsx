import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';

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
            <label className="block text-xs text-slate-400">Table name</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
              className="input-base w-full"
              placeholder="e.g. Server Room A"
            />
          </div>

          {/* Slot count */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-400">Slots</label>
              <span className="text-xs font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded">{slotCount}</span>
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
            <label className="block text-xs text-slate-400">Orientation</label>
            <div className="flex gap-2">
              {(['horizontal', 'vertical'] as const).map((o) => (
                <button
                  key={o}
                  onClick={() => setOrientation(o)}
                  className={`flex-1 py-1.5 text-xs rounded-lg border transition-colors capitalize ${
                    orientation === o
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                      : 'border-slate-700 text-slate-400 hover:border-slate-600'
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div className="space-y-1.5">
            <label className="block text-xs text-slate-400">Color</label>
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
          <button onClick={onCancel} className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 rounded-lg transition-colors">
            Cancel
          </button>
          <button
            onClick={handleAdd}
            disabled={!name.trim()}
            className="px-4 py-2 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-40"
          >
            Add Table
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
