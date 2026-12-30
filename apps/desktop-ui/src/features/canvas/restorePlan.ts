import type { CanvasData } from '@enterprise-it/shared';

/**
 * Undo brings back where things stood, not who sits where: placing a PC is a task with its own history.
 * Desks that still exist keep today's PC. A desk that comes back gets its old PC only if that PC is not placed now.
 */
export function restorePlan(before: CanvasData, now: CanvasData): CanvasData {
  const today = new Map(now.rooms.flatMap((r) => r.slots).map((s) => [s.id, s.machineId]));
  const placed = new Set([...today.values()].filter(Boolean).map((id) => id!.replace(/^pending(-out)?:/, '')));
  return {
    ...before,
    rooms: before.rooms.map((r) => ({
      ...r,
      slots: r.slots.map((s) => {
        if (today.has(s.id)) return { ...s, machineId: today.get(s.id)! };
        const free = s.machineId && !s.machineId.startsWith('pending') && !placed.has(s.machineId);
        return { ...s, machineId: free ? s.machineId : null };
      }),
    })),
  };
}
