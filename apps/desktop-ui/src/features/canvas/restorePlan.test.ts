import { expect, test } from 'vitest';
import type { CanvasData } from '@enterprise-it/shared';
import { restorePlan } from './restorePlan';

const plan = (...slots: [string, string | null][]) =>
  ({ rooms: [{ id: 'r', name: '', x: 0, y: 0, width: 1, height: 1, color: '', slots: slots.map(([id, machineId]) => ({ id, x: 0, y: 0, machineId })) }] }) as CanvasData;
const pcs = (p: CanvasData) => p.rooms.flatMap((r) => r.slots.map((s) => s.machineId));

test('keeps the PC placed after the undone change', () => {
  expect(pcs(restorePlan(plan(['a', null]), plan(['a', 'pc1'])))).toEqual(['pc1']);
});

test('undo cannot restore historical assignments', () => {
  expect(pcs(restorePlan(plan(['a', 'pc1'], ['b', 'pc2']), plan(['b', 'pc2'])))).toEqual([null, 'pc2']);
  expect(pcs(restorePlan(plan(['a', 'pc1'], ['b', null]), plan(['b', 'pending:pc1'])))).toEqual([null, 'pending:pc1']);
});

test('geometry saves strip both pending overlays and preserve displaced occupants', () => {
  expect(pcs(restorePlan(plan(['a', 'pending-out:x'], ['b', 'pending:x'], ['c', 'pending:y']),
    plan(['a', 'x'], ['b', 'z'])))).toEqual(['x', 'z', null]);
});
