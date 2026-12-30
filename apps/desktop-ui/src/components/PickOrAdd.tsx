import { useState } from 'react';
import { Dropdown } from '@/components/Dropdown';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const ADD = '__add';

/** A list to choose from, with a last entry to type something that is not in it yet. */
export function PickOrAdd({ id, value, onChange, options, addLabel, autoFocus }: {
  id: string; value: string; onChange: (value: string) => void; options: readonly string[]; addLabel: string; autoFocus?: boolean;
}) {
  const [typing, setTyping] = useState(false);
  if (typing) {
    return (
      <div className="flex gap-1.5">
        <Input id={id} autoFocus value={value} maxLength={100} onChange={(e) => onChange(e.target.value)} placeholder="Type the new name" />
        <Button type="button" variant="ghost" onClick={() => { setTyping(false); onChange(''); }}>List</Button>
      </div>
    );
  }
  const all = [...new Set([...options, ...(value ? [value] : [])])].sort((a, b) => a.localeCompare(b));
  return (
    <Dropdown id={id} autoFocus={autoFocus} value={value} onChange={(v) => { if (v === ADD) { onChange(''); setTyping(true); } else onChange(v); }}
      options={[['', 'None'], ...all.map((o) => [o, o] as const), [ADD, addLabel]]} />
  );
}
