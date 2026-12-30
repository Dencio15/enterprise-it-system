import { expect, test } from 'vitest';
import type { CanvasData } from '@enterprise-it/shared';
import { restorePlan } from './restorePlan';

const plan = (...slots: [string, string | null][]) =>
  ({ rooms: [{ id: 'r', name: '', x: 0, y: 0, width: 1, height: 1, color: '', slots: slots.map(([id, machineId]) => ({ id, x: 0, y: 0, machineId })) }] }) as CanvasData;
const pcs = (p: CanvasData) => p.rooms.flatMap((r) => r.slots.map((s) => s.machineId));

test('keeps the PC placed after the undone change', () => {
  expect(pcs(restorePlan(plan(['a', null]), plan(['a', 'pc1'])))).toEqual(['pc1']);
});

test('a deleted desk comes back with its PC, unless that PC moved elsewhere', () => {
  expect(pcs(restorePlan(plan(['a', 'pc1'], ['b', 'pc2']), plan(['b', 'pc2'])))).toEqual(['pc1', 'pc2']);
  expect(pcs(restorePlan(plan(['a', 'pc1'], ['b', null]), plan(['b', 'pending:pc1'])))).toEqual([null, 'pending:pc1']);
});
