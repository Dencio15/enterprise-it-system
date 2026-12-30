import type { CanvasData } from '@enterprise-it/shared';

// Geometry edits and undo never persist pending markers or resurrect previous occupants.
export function restorePlan(before: CanvasData, now: CanvasData): CanvasData {
  const today = new Map(now.rooms.flatMap((r) => r.slots).map((s) => [s.id, s.machineId]));
  return {
    ...before,
    rooms: before.rooms.map((r) => ({
      ...r,
      slots: r.slots.map((s) => ({ ...s, machineId: today.get(s.id) ?? null })),
    })),
  };
}
