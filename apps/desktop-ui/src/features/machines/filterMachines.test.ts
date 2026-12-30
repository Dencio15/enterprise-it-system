import { expect, test } from 'vitest';
import type { Machine } from '@enterprise-it/shared';
import { filterMachines } from './filterMachines';

const pc = (hostname: string, status: Machine['status'], extra: Partial<Machine> = {}) =>
  ({ hostname, status, macAddress: '', ipAddress: null, assignedEmployeeName: null, os: null, ...extra }) as Machine;
const fleet = [
  pc('PC-10', 'Offline'), pc('PC-1', 'Online', { ipAddress: '10.0.0.7' }),
  pc('PC-2', 'Offline', { assignedEmployeeName: 'Ana Cruz' }), pc('PC-3', 'Pending'),
];
const names = (list: Machine[]) => list.map((m) => m.hostname);

test('puts offline first and sorts names by number', () => {
  expect(names(filterMachines(fleet, '', null))).toEqual(['PC-2', 'PC-10', 'PC-3', 'PC-1']);
});

test('searches IP and employee, ignoring case and spaces', () => {
  expect(names(filterMachines(fleet, '10.0.0', null))).toEqual(['PC-1']);
  expect(names(filterMachines(fleet, ' ana ', null))).toEqual(['PC-2']);
});

test('combines status with search', () => {
  expect(names(filterMachines(fleet, 'pc-1', 'Offline'))).toEqual(['PC-10']);
});
