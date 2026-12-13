import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tablePageNumbers, tablePageRange, tableRowNumber } from '../src/ui/table-pagination.ts';
import { translate } from '../src/features/preferences/messages.ts';
import { formatTableDate, tableDateOptions } from '../src/ui/table-date.ts';


test('table page controls stay inside the available pages as the current page moves', () => {
  assert.deepEqual(tablePageNumbers(1, 10, 3), [1, 2, 3]);
  assert.deepEqual(tablePageNumbers(5, 10, 3), [4, 5, 6]);
  assert.deepEqual(tablePageNumbers(10, 10, 3), [8, 9, 10]);
  assert.deepEqual(tablePageNumbers(9, 2, 5), [1, 2]);
  assert.deepEqual(tablePageNumbers(1, 0, 3), []);
});

test('the footer reports returned rows, including partial final pages', () => {
  const range = tablePageRange({ page: 4, pageSize: 5, totalItems: 18, totalPages: 4 }, 3);
  assert.deepEqual(range, { first: 16, last: 18 });
  assert.equal(translate('en', 'recordRange', { ...range, total: 18 }), '16–18 of 18');
  assert.deepEqual(tablePageRange({ page: 2, pageSize: 5, totalItems: 18, totalPages: 4 }, 3), { first: 6, last: 8 });
  assert.equal(tablePageRange({ page: 5, pageSize: 5, totalItems: 18, totalPages: 4 }, 0), undefined);
});

test('table row numbers continue across pages, including a partial page', () => {
  assert.equal(tableRowNumber({ page: 1, pageSize: 5 }, 0), 1);
  assert.equal(tableRowNumber({ page: 2, pageSize: 5 }, 0), 6);
  assert.equal(tableRowNumber({ page: 4, pageSize: 5 }, 2), 18);
});

test('creation dates follow the selected format and fall back for missing data', () => {
  const timestamp = '2026-12-12T21:00:00.000Z';
  const format = new Intl.DateTimeFormat('en-IN', { ...tableDateOptions, timeZone: 'Asia/Kolkata' });
  assert.equal(formatTableDate(timestamp, format), '13 Dec 2026');
  assert.equal(formatTableDate(undefined, format), undefined);
  assert.equal(formatTableDate('invalid date', format), undefined);

  const hindi = new Intl.DateTimeFormat('hi-IN', { ...tableDateOptions, timeZone: 'Asia/Kolkata' });
  assert.equal(formatTableDate(timestamp, hindi), hindi.format(new Date(timestamp)));
});
