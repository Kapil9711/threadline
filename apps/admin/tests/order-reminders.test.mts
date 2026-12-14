import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Order } from '../src/api/types.ts';
import { buildOrderNotificationPlan } from '../src/features/notifications/order-reminders.ts';
import { ORDER_VIBRATION_PATTERN } from '../src/features/notifications/channel.ts';

test('admin notification channel vibration pattern meets Notifee requirements', () => {
  assert.equal(ORDER_VIBRATION_PATTERN.length % 2, 0);
  assert.ok(ORDER_VIBRATION_PATTERN.every((duration) => duration > 0));
});

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ord-1',
    srno: 1,
    orderNumber: 'TL-000001',
    fulfillmentDate: '2026-12-20',
    status: 'in_progress',
    paymentStatus: 'unpaid',
    paymentMode: '',
    totalAmount: 100000,
    paymentAmount: 0,
    overdue: false,
    createdAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

test('buildOrderNotificationPlan schedules 1-day-before and overdue alerts for future open orders', () => {
  const now = new Date(2026, 11, 13, 10, 0, 0); // Dec 13, 2026 10:00 AM
  const plan = buildOrderNotificationPlan([makeOrder({ fulfillmentDate: '2026-12-20' })], now);

  assert.equal(plan.length, 2);
  assert.equal(plan[0].kind, 'due_soon');
  assert.equal(plan[0].fireAt?.getFullYear(), 2026);
  assert.equal(plan[0].fireAt?.getMonth(), 11);
  assert.equal(plan[0].fireAt?.getDate(), 19);

  assert.equal(plan[1].kind, 'overdue');
  assert.equal(plan[1].fireAt?.getDate(), 21);
});

test('buildOrderNotificationPlan triggers immediate alert when due tomorrow after 9 AM or already overdue', () => {
  const now = new Date(2026, 11, 13, 14, 0, 0); // Dec 13, 2026 2:00 PM
  const dueTomorrow = makeOrder({ id: 'ord-due', orderNumber: 'TL-000002', fulfillmentDate: '2026-12-14' });
  const overdueOrder = makeOrder({ id: 'ord-over', orderNumber: 'TL-000003', fulfillmentDate: '2026-12-12', overdue: true });

  const plan = buildOrderNotificationPlan([dueTomorrow, overdueOrder], now);

  const dueSoon = plan.find((item) => item.orderId === 'ord-due' && item.kind === 'due_soon');
  assert.ok(dueSoon);
  assert.equal(dueSoon.fireAt, null);

  const overdue = plan.find((item) => item.orderId === 'ord-over' && item.kind === 'overdue');
  assert.ok(overdue);
  assert.equal(overdue.fireAt, null);
});

test('buildOrderNotificationPlan ignores collected and cancelled orders', () => {
  const now = new Date(2026, 11, 13, 10, 0, 0);
  const plan = buildOrderNotificationPlan([
    makeOrder({ id: '1', status: 'collected', fulfillmentDate: '2026-12-10', overdue: true }),
    makeOrder({ id: '2', status: 'cancelled', fulfillmentDate: '2026-12-10', overdue: true }),
  ], now);
  assert.equal(plan.length, 0);
});

test('buildOrderNotificationPlan includes full order details and admin uses Notifee without expo-notifications', () => {
  const now = new Date(2026, 11, 13, 14, 0, 0);
  const plan = buildOrderNotificationPlan([
    makeOrder({
      id: 'ord-rich',
      orderNumber: 'TL-000099',
      customerName: 'Asha Sharma',
      fulfillmentDate: '2026-12-14',
      status: 'in_progress',
      paymentStatus: 'partial',
      totalAmount: 150000,
      paymentAmount: 50000,
      notes: 'Bridal blouse fitting',
      thumbnailImage: 'https://cdn.example.com/order-99.jpg',
    }),
  ], now);

  const dueSoon = plan.find((item) => item.kind === 'due_soon');
  assert.ok(dueSoon);
  assert.equal(dueSoon.subtitle, 'TL-000099 · Asha Sharma · In progress');
  assert.match(dueSoon.detailText, /Payment: Partial \(₹500 \/ ₹1500, due ₹1000\)/);
  assert.match(dueSoon.detailText, /Notes: Bridal blouse fitting/);
  assert.equal(dueSoon.thumbnailImage, 'https://cdn.example.com/order-99.jpg');

  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(pkg.dependencies['@notifee/react-native']);
  assert.equal(pkg.dependencies['expo-notifications'], undefined);
});
