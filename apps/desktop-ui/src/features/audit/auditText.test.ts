import { expect, test } from 'vitest';
import { detailPairs, words } from './auditText';

test('reads every kind of details', () => {
  expect(detailPairs('"username=ana role=HR"')).toEqual([['username', 'ana'], ['role', 'HR']]);
  expect(detailPairs('"name=Dell 24in Monitor to=PC-1"')).toEqual([['name', 'Dell 24in Monitor'], ['to', 'PC-1']]);
  expect(detailPairs('{"a":1,"b":null}')).toEqual([['a', '1'], ['b', '']]);
  expect(detailPairs('"approval email not sent"')).toEqual([['', 'approval email not sent']]);
  expect(detailPairs('not json')).toEqual([['', 'not json']]);
  expect(detailPairs(null)).toEqual([]);
});

test('makes words from action names', () => {
  expect(words('Machine.KeyReset')).toBe('Machine key reset');
  expect(words('PasswordChanged')).toBe('Password changed');
});
