import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasPermission } from '../src/features/access/store.ts';
import { getOrderDueCountdown, mergeOrderPages, partitionOrderTasks } from '../src/features/orders/tasks.ts';
import { bottomDockItems, completedSwipe, customFeatureNavItems, expandActiveDockTab, formatFeatureLabel, isActiveTab, isDrawerSwipeStart, landingRoute, pagerDragPosition, pagerSwipeIndex, routeRequiresClient, shopTabs } from '../src/features/navigation/shop-navigation.ts';

const rightSwipe = { startX: 160, dx: 84, dy: 9, vx: 0.35, edgeWidth: 24 };
const leftSwipe = { ...rightSwipe, dx: -84, vx: -0.35 };
const client = shopTabs('client');

test('the pager reveals the live neighboring page in either direction, proportional to the drag', () => {
  assert.equal(pagerDragPosition(1, -97.5, 390, 4), 1.25);
  assert.equal(pagerDragPosition(1, 195, 390, 4), 0.5);
  assert.equal(pagerDragPosition(1, -800, 390, 4), 2);
  assert.equal(pagerDragPosition(0, 200, 390, 4), 0);
  assert.equal(pagerDragPosition(3, -200, 390, 4), 3);
});

test('a swipe either settles on the adjacent page or returns to its starting page', () => {
  assert.equal(pagerSwipeIndex(0, 4, { ...leftSwipe, dx: -115 }, 390), 1);
  assert.equal(pagerSwipeIndex(3, 4, { ...rightSwipe, dx: 115 }, 390), 2);
  assert.equal(pagerSwipeIndex(1, 4, leftSwipe, 390), 1);
  assert.equal(pagerSwipeIndex(1, 4, { ...leftSwipe, dx: -42, vx: -0.72 }, 390), 2);
  assert.equal(pagerSwipeIndex(3, 4, { ...leftSwipe, dx: -115 }, 390), 3);
  assert.equal(pagerSwipeIndex(1, 4, { dx: 130, dy: 120, vx: 1 }, 390), 1);
});

test('only an inward swipe starting at the left edge belongs to the drawer', () => {
  assert.equal(isDrawerSwipeStart(18, 24, 40), true);
  assert.equal(isDrawerSwipeStart(25, 24, 40), false);
  assert.equal(isDrawerSwipeStart(18, 24, -40), false);
});

test('gestures preserve scroll, reject short nudges, and accept purposeful flicks', () => {
  assert.equal(completedSwipe({ dx: 100, dy: 90, vx: 1 }), false);
  assert.equal(completedSwipe({ dx: -18, dy: 2, vx: -0.8 }), false);
  assert.equal(completedSwipe({ dx: -32, dy: 5, vx: -0.8 }), true);
  assert.equal(completedSwipe({ dx: -32, dy: 5, vx: 0.8 }), false);
});

test('client pager pages include only authorized tabs, while nested screens retain their active tab', () => {
  assert.deepEqual(client.map(tab => tab.route), ['/orders', '/tasks']);
  assert.equal(client[pagerSwipeIndex(0, client.length, { ...leftSwipe, dx: -120 }, 390)].route, '/tasks');
  assert.equal(client[pagerSwipeIndex(1, client.length, { ...rightSwipe, dx: 120 }, 390)].route, '/orders');
  assert.equal(isActiveTab('/orders/order-1', client[0]), true);
  assert.equal(isActiveTab('/orders-archive', client[0]), false);
});

test('the dock keeps all four labels stacked on narrow screens and at larger text sizes', () => {
  assert.equal(expandActiveDockTab(390, 1), true);
  assert.equal(expandActiveDockTab(359, 1), false);
  assert.equal(expandActiveDockTab(390, 1.3), false);
});

test('dynamic role permissions filter shop tabs and gate actions', () => {
  const perms = [
    { featureKey: 'orders', read: true, create: true, edit: false, delete: false },
    { featureKey: 'customers', read: true, create: false, edit: false, delete: false },
  ];
  assert.deepEqual(shopTabs('client', perms).map(tab => tab.route), ['/customers', '/orders']);
  const adminAccount = { id: '1', email: 'a@b.test', role: 'admin' as const, customerId: null };
  assert.equal(hasPermission(adminAccount, null, 'orders', 'edit'), true);
  assert.equal(hasPermission(adminAccount, perms, 'orders', 'create'), true);
  assert.equal(hasPermission(adminAccount, perms, 'orders', 'edit'), false);
  assert.equal(hasPermission(adminAccount, perms, 'overview', 'read'), false);
});

test('partitionOrderTasks splits open orders into due this week and overdue', () => {
  const sample = [
    { id: '1', clientId: 'c1', orderNumber: 'TL-1', fulfillmentDate: '2026-12-15', status: 'received', paymentStatus: 'unpaid', paymentMode: '', overdue: false, createdAt: '' },
    { id: '2', clientId: 'c1', orderNumber: 'TL-2', fulfillmentDate: '2026-12-12', status: 'in_progress', paymentStatus: 'unpaid', paymentMode: '', overdue: true, createdAt: '' },
    { id: '3', clientId: 'c1', orderNumber: 'TL-3', fulfillmentDate: '2026-12-25', status: 'received', paymentStatus: 'unpaid', paymentMode: '', overdue: false, createdAt: '' },
    { id: '4', clientId: 'c1', orderNumber: 'TL-4', fulfillmentDate: '2026-12-15', status: 'collected', paymentStatus: 'paid', paymentMode: 'Cash', overdue: false, createdAt: '' },
  ] as const;
  const { dueThisWeek, overdue } = partitionOrderTasks(sample, '2026-12-14', '2026-12-20');
  assert.deepEqual(dueThisWeek.map((item) => item.id), ['1']);
  assert.deepEqual(overdue.map((item) => item.id), ['2']);
});

test('mergeOrderPages flattens infinite query pages and deduplicates by id', () => {
  const merged = mergeOrderPages([
    { items: [{ id: '1' }, { id: '2' }] },
    { items: [{ id: '2' }, { id: '3' }] },
  ]);
  assert.deepEqual(merged.map((item) => item.id), ['1', '2', '3']);
  assert.deepEqual(mergeOrderPages(undefined), []);
});

test('getOrderDueCountdown calculates live remaining and overdue durations', () => {
  // Deadline for 2026-12-13 is 2026-12-14 00:00:00 local time.
  const twoHoursThreeMinFiveSecBefore = new Date(2026, 11, 13, 21, 56, 55, 0).getTime();
  const urgent = getOrderDueCountdown('2026-12-13', 'received', twoHoursThreeMinFiveSecBefore);
  assert.deepEqual(urgent, { isOverdue: false, urgent: true, formatted: '2h 3m 5s' });

  const oneDayAhead = new Date(2026, 11, 12, 22, 0, 0, 0).getTime();
  const upcoming = getOrderDueCountdown('2026-12-13', 'in_progress', oneDayAhead);
  assert.deepEqual(upcoming, { isOverdue: false, urgent: false, formatted: '1d 2h 0m 0s' });

  const oneHourOverdue = new Date(2026, 11, 14, 1, 0, 10, 0).getTime();
  const overdue = getOrderDueCountdown('2026-12-13', 'ready', oneHourOverdue);
  assert.deepEqual(overdue, { isOverdue: true, urgent: true, formatted: '1h 0m 10s' });

  assert.equal(getOrderDueCountdown('2026-12-13', 'collected', twoHoursThreeMinFiveSecBefore), null);
  assert.equal(getOrderDueCountdown('2026-12-13', 'cancelled', twoHoursThreeMinFiveSecBefore), null);
});

test('routeRequiresClient includes tasks alongside dashboard, customers, and orders', () => {
  for (const route of ['/', '/dashboard', '/tasks', '/customers', '/customers/approve', '/orders', '/orders/123']) {
    assert.equal(routeRequiresClient(route), true, `Expected ${route} to require client selection`);
  }
  assert.equal(isActiveTab('/customers/approve', { route: '/customers', label: 'customers', icon: 'customers' }), false);
  for (const route of ['/clients', '/roles', '/features', '/settings']) {
    assert.equal(routeRequiresClient(route), false, `Expected ${route} not to require client selection`);
  }
});

test('landingRoute redirects to overview (/dashboard) when permitted and falls back safely otherwise', () => {
  assert.equal(landingRoute({ id: '1', email: 'a@test.com', role: 'admin', customerId: null }), '/dashboard');
  assert.equal(
    landingRoute({
      id: '2',
      email: 'c@test.com',
      role: 'client',
      customerId: null,
      rbacRoleId: 'r1',
      permissions: [
        { featureKey: 'overview', read: true, create: false, edit: false, delete: false },
        { featureKey: 'orders', read: true, create: true, edit: true, delete: false },
      ],
    }),
    '/dashboard',
  );
  assert.equal(
    landingRoute({
      id: '3',
      email: 'c2@test.com',
      role: 'client',
      customerId: null,
      rbacRoleId: 'r2',
      permissions: [{ featureKey: 'orders', read: true, create: false, edit: false, delete: false }],
    }),
    '/orders',
  );
  assert.equal(landingRoute({ id: '4', email: 'c3@test.com', role: 'client', customerId: null }), '/orders');
});

test('customFeatureNavItems shows added features when permitted and hides them when client lacks read permission', () => {
  const features = [
    { id: 'f1', key: 'customers', name: 'Customers', actions: ['read', 'create', 'edit', 'delete'] as const, active: true, showInBottomTab: true, tabOrder: 2, createdAt: '', updatedAt: '' },
    { id: 'f2', key: 'customer_approval', name: 'Customer Approval', actions: ['read', 'edit'] as const, active: true, showInBottomTab: false, tabOrder: 4, createdAt: '', updatedAt: '' },
    { id: 'f3', key: 'daily_reports', name: 'Daily Reports', actions: ['read'] as const, active: true, showInBottomTab: true, tabOrder: 0, createdAt: '', updatedAt: '' },
    { id: 'f4', key: 'hidden_feature', name: 'Hidden', actions: ['read'] as const, active: false, showInBottomTab: true, tabOrder: 1, createdAt: '', updatedAt: '' },
  ];

  // Admin without active client sees active custom features (inactive hidden)
  const adminItems = customFeatureNavItems(
    { id: 'a1', email: 'a@test.com', role: 'admin', customerId: null },
    null,
    features as unknown as import('../src/api/types.ts').Feature[],
  );
  assert.deepEqual(
    adminItems.map((i) => ({ key: i.key, route: i.route })),
    [
      { key: 'customer_approval', route: '/customers/approve' },
      { key: 'daily_reports', route: '/features/daily_reports' },
    ],
  );

  // bottomDockItems orders active + permitted features with showInBottomTab=true by tabOrder
  const adminDock = bottomDockItems(
    { id: 'a1', email: 'a@test.com', role: 'admin', customerId: null },
    null,
    features as unknown as import('../src/api/types.ts').Feature[],
  );
  assert.deepEqual(adminDock.map((d) => d.route), ['/features/daily_reports', '/customers']);

  // shopTabs(..., onlyBottomTabs=true) excludes tabs with showInBottomTab=false from SwipePager
  const swipeTabs = shopTabs(
    'admin',
    null,
    features as unknown as import('../src/api/types.ts').Feature[],
    true,
  );
  assert.deepEqual(swipeTabs.map((t) => t.route), ['/dashboard', '/tasks', '/customers', '/orders']);
  const subsetFeatures = [
    { id: 'o1', key: 'overview', name: 'Overview', actions: ['read'] as const, active: true, showInBottomTab: true, tabOrder: 0, createdAt: '', updatedAt: '' },
    { id: 't1', key: 'tasks', name: 'Tasks', actions: ['read'] as const, active: true, showInBottomTab: true, tabOrder: 1, createdAt: '', updatedAt: '' },
    { id: 'c1', key: 'customers', name: 'Customers', actions: ['read'] as const, active: true, showInBottomTab: false, tabOrder: 2, createdAt: '', updatedAt: '' },
    { id: 'r1', key: 'orders', name: 'Orders', actions: ['read'] as const, active: true, showInBottomTab: false, tabOrder: 3, createdAt: '', updatedAt: '' },
  ];
  assert.deepEqual(
    shopTabs('admin', null, subsetFeatures as unknown as import('../src/api/types.ts').Feature[], true).map((t) => t.route),
    ['/dashboard', '/tasks'],
  );

  // Client with only customer_approval:read sees Customer Approval and does NOT see Daily Reports
  const clientAccount = {
    id: 'c1',
    email: 'c@test.com',
    role: 'client' as const,
    customerId: null,
    rbacRoleId: 'r1',
    permissions: [
      { featureKey: 'customers', read: true, create: false, edit: false, delete: false },
      { featureKey: 'customer_approval', read: true, create: false, edit: true, delete: false },
      { featureKey: 'daily_reports', read: false, create: false, edit: false, delete: false },
    ],
  };
  const clientItems = customFeatureNavItems(clientAccount, null);
  assert.deepEqual(clientItems.map((i) => i.key), ['customer_approval']);
  assert.equal(clientItems[0].label, 'Customer Approval');
  assert.equal(clientItems[0].route, '/customers/approve');

  // Client with no custom feature permissions sees none (even when features are loaded)
  const restrictedClient = {
    ...clientAccount,
    permissions: [{ featureKey: 'customers', read: true, create: false, edit: false, delete: false }],
  };
  assert.deepEqual(customFeatureNavItems(restrictedClient, null), []);
  assert.deepEqual(
    customFeatureNavItems(
      restrictedClient,
      null,
      features as unknown as import('../src/api/types.ts').Feature[],
    ),
    [],
  );

  // Admin acting as a client whose role lacks customer_approval does not see Customer Approval
  const adminAccount = { id: 'a1', email: 'a@test.com', role: 'admin' as const, customerId: null };
  assert.deepEqual(
    customFeatureNavItems(
      adminAccount,
      [{ featureKey: 'orders', read: true, create: false, edit: false, delete: false }],
      features as unknown as import('../src/api/types.ts').Feature[],
    ),
    [],
  );

  assert.equal(formatFeatureLabel('monthly_gst_report'), 'Monthly Gst Report');
});
