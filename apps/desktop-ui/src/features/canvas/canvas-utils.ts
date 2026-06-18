import type { CanvasSlot } from '@enterprise-it/shared';

export const SLOT_W   = 96;
export const SLOT_H   = 78;
export const SLOT_GAP = 8;
export const T_PAD    = 10;
export const T_HEAD   = 32;
export const GRID     = 20;

export const snap   = (v: number) => Math.round(v / GRID) * GRID;
export const snapUp = (v: number) => Math.ceil(v  / GRID) * GRID;

export function calcTableDims(count: number, orientation: 'horizontal' | 'vertical') {
  if (count === 0) return { width: snapUp(130), height: snapUp(T_HEAD + T_PAD * 2 + 24) };
  return orientation === 'horizontal'
    ? { width:  snapUp(T_PAD * 2 + count * SLOT_W + Math.max(0, count - 1) * SLOT_GAP),
        height: snapUp(T_HEAD + T_PAD * 2 + SLOT_H) }
    : { width:  snapUp(T_PAD * 2 + SLOT_W),
        height: snapUp(T_HEAD + T_PAD + count * SLOT_H + Math.max(0, count - 1) * SLOT_GAP + T_PAD) };
}

export function calcSlotPositions(count: number, orientation: 'horizontal' | 'vertical') {
  return Array.from({ length: count }, (_, i) => ({
    x: orientation === 'horizontal' ? T_PAD + i * (SLOT_W + SLOT_GAP) : T_PAD,
    y: orientation === 'vertical'   ? T_PAD + i * (SLOT_H + SLOT_GAP) : T_PAD,
  }));
}

export function reflowSlots(slots: CanvasSlot[], orientation: 'horizontal' | 'vertical'): CanvasSlot[] {
  const positions = calcSlotPositions(slots.length, orientation);
  return slots.map((s, i) => ({ ...s, x: positions[i].x, y: positions[i].y }));
}
