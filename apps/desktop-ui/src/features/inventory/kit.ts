import { Headphones, Keyboard, Monitor, Mouse, Webcam } from 'lucide-react';

/** What one PC may have. Only for showing: the server decides, in WorkstationKit.cs. */
export const KIT = [
  { kind: 'monitor', label: 'Monitor', max: 2, icon: Monitor },
  { kind: 'mouse', label: 'Mouse', max: 1, icon: Mouse },
  { kind: 'keyboard', label: 'Keyboard', max: 1, icon: Keyboard },
  { kind: 'headset', label: 'Headset', max: 1, icon: Headphones },
  { kind: 'webcam', label: 'Webcam', max: 1, icon: Webcam },
] as const;

export const ITEM_TYPES = [...KIT.map((k) => k.label), 'Phone', 'Printer', 'Network', 'Power', 'Other'];

export const kindOf = (item: { type: string | null; name: string }) => {
  const text = (item.type?.trim() || item.name).toLowerCase();
  return KIT.find((k) => text.includes(k.kind))?.kind;
};
