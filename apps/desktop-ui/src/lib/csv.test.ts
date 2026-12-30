import { expect, test } from 'vitest';
import { parseCsv, toCsv } from './csv';

test('survives a round trip with quotes, commas, line breaks and formulas', () => {
  const rows = [{ name: 'Peña, "Ana"', note: 'two\nlines' }, { name: '=1+1', note: '-5' }];
  const csv = toCsv(['name', 'note'], rows);
  expect(csv).toContain("'=1+1");
  expect(parseCsv('\uFEFF' + csv)).toEqual(rows);
});

test('reads plain files with blank lines and missing cells', () => {
  expect(parseCsv('name, type\r\n\r\nMouse\nKeyboard , USB\n')).toEqual([{ name: 'Mouse', type: '' }, { name: 'Keyboard', type: 'USB' }]);
});
