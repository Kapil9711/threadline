import assert from 'node:assert/strict';
import test from 'node:test';
import { availableSearchModes, buildOverviewMetrics, resolveSearchAction } from '../src/features/overview/overview-model.ts';
import { messages } from '../src/features/preferences/messages.ts';

test('availableSearchModes reflects customer and order read permissions', () => {
  assert.deepEqual(availableSearchModes(true, true), ['customer', 'order']);
  assert.deepEqual(availableSearchModes(true, false), ['customer']);
  assert.deepEqual(availableSearchModes(false, true), ['order']);
  assert.deepEqual(availableSearchModes(false, false), []);
});

test('resolveSearchAction trims query, respects permissions, and falls back safely', () => {
  assert.deepEqual(resolveSearchAction('customer', '  Asha  ', true, true), {
    target: '/customers',
    mode: 'customer',
    query: 'Asha',
  });
  assert.deepEqual(resolveSearchAction('order', ' ORD-12 ', true, true), {
    target: '/orders',
    mode: 'order',
    query: 'ORD-12',
  });
  assert.deepEqual(resolveSearchAction('customer', 'ORD-99', false, true), {
    target: '/orders',
    mode: 'order',
    query: 'ORD-99',
  });
  assert.equal(resolveSearchAction('order', 'anything', false, false), null);
});

test('buildOverviewMetrics maps KPI cards and clamps progress safely', () => {
  const normal = buildOverviewMetrics({
    timezone: 'Asia/Kolkata',
    today: '2026-12-13',
    weekStart: '2026-12-13',
    weekEnd: '2026-12-19',
    totalCustomers: 42,
    openOrders: 10,
    dueThisWeek: 4,
    overdueOrders: 2,
    upcomingOrders: [],
  });
  assert.deepEqual(normal, [
    { key: 'openOrders', value: 10, tone: 'ready', unitKey: 'ordersUnit' },
    { key: 'upcomingOrders', value: 4, tone: 'accent', unitKey: 'next7DaysUnit', progress: 0.4 },
    { key: 'overdueOrders', value: 2, tone: 'danger', unitKey: 'overdueUnit' },
  ]);

  const empty = buildOverviewMetrics({
    timezone: 'Asia/Kolkata',
    today: '2026-12-13',
    weekStart: '2026-12-13',
    weekEnd: '2026-12-19',
    totalCustomers: 0,
    openOrders: 0,
    dueThisWeek: 3,
    overdueOrders: 0,
    upcomingOrders: [],
  });
  assert.equal(empty[1].progress, 0);
});

test('overview bento translations exist in both English and Hindi', () => {
  const keys = [
    'quickSearchPlaceholder',
    'searchMode',
    'ordersUnit',
    'next7DaysUnit',
    'registeredUnit',
    'overdueUnit',
    'activeWorkload',
    'createOrderSubtitle',
    'addCustomerSubtitle',
    'manageRolesSubtitle',
    'viewAllOrdersSubtitle',
    'adminOnly',
    'adminOnlyNotice',
    'manageFeaturesSubtitle',
    'manageClientsSubtitle',
  ] as const;

  for (const key of keys) {
    assert.ok(messages.en[key].length > 0, `missing en.${key}`);
    assert.ok(messages.hi[key].length > 0, `missing hi.${key}`);
  }
});
