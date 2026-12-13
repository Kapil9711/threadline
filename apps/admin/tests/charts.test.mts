import assert from 'node:assert/strict';
import { test } from 'node:test';
import { barWidth, formatOverviewDate, groupDueDates } from '../src/features/overview/chart.ts';
import { translate } from '../src/features/preferences/messages.ts';

test('fulfillment chart groups the scheduled records by date in calendar order', () => {
  assert.deepEqual(groupDueDates([]), []);
  assert.deepEqual(groupDueDates([
    { fulfillmentDate: '2026-12-15' }, { fulfillmentDate: '2026-12-12' },
    { fulfillmentDate: '2026-12-15' }, { fulfillmentDate: '2027-01-01' },
  ]), [
    { date: '2026-12-12', count: 1 }, { date: '2026-12-15', count: 2 },
    { date: '2027-01-01', count: 1 },
  ]);
});

test('chart bars share a scale, stay inside their tracks, and handle no open orders', () => {
  assert.equal(barWidth(3, 12), '25%');
  assert.equal(barWidth(5, 10), '50%');
  assert.equal(barWidth(7, 4), '100%');
  assert.equal(barWidth(0, 0), '0%');
  assert.equal(barWidth(-4, 5), '0%');
});

test('the fulfillment chart tells users how many scheduled records it includes', () => {
  assert.match(translate('en', 'fulfillmentScheduleHelp', { count: 10 }), /next 10 scheduled orders/);
  assert.match(translate('hi', 'fulfillmentScheduleHelp', { count: 10 }), /10/);
});

test('the overview heading uses the shop’s calendar date and selected locale', () => {
  assert.equal(formatOverviewDate('2026-12-14', 'en-IN'), 'Monday, 14 December');
  assert.match(formatOverviewDate('2026-12-14', 'hi-IN'), /14.*दिसंबर/);
});
