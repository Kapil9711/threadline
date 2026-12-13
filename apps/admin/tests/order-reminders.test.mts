import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from '../src/api/types.ts';
import { buildOrderNotificationPlan } from '../src/features/notifications/order-reminders.ts';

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
