import type { Order } from '../../api/types.ts';

export type OrderReminderKind = 'due_soon' | 'overdue';

export type PlannedOrderNotification = {
  id: string;
  orderId: string;
  orderNumber: string;
  kind: OrderReminderKind;
  fulfillmentDate: string;
  title: string;
  body: string;
  fireAt: Date | null;
};

function parseCalendarDate(isoDate: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  return { year, month, day };
}

function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysLocal(year: number, month: number, day: number, delta: number, hour = 9): Date {
  return new Date(year, month - 1, day + delta, hour, 0, 0, 0);
}

/**
 * Builds deterministic 1-day-before (`due_soon`) and `overdue` local notification plans
 * for all open orders (`status !== 'collected' && status !== 'cancelled'`).
 */
export function buildOrderNotificationPlan(orders: readonly Order[], now: Date = new Date()): PlannedOrderNotification[] {
  const todayKey = localDateKey(now);
  const plan: PlannedOrderNotification[] = [];

  for (const order of orders) {
    if (order.status === 'collected' || order.status === 'cancelled') continue;
    const parsed = parseCalendarDate(order.fulfillmentDate);
    if (!parsed) continue;

    const customer = 'customerName' in order && order.customerName ? ` (${order.customerName})` : '';
    const dayBeforeAt9 = addDaysLocal(parsed.year, parsed.month, parsed.day, -1, 9);
    const dayBeforeKey = localDateKey(dayBeforeAt9);
    const overdueAt9 = addDaysLocal(parsed.year, parsed.month, parsed.day, 1, 9);

    // 1. Due tomorrow (1 day before fulfillmentDate)
    if (now < dayBeforeAt9) {
      plan.push({
        id: `order:${order.id}:due_soon:${order.fulfillmentDate}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        kind: 'due_soon',
        fulfillmentDate: order.fulfillmentDate,
        title: 'Order Due Tomorrow',
        body: `Order ${order.orderNumber}${customer} is due tomorrow (${order.fulfillmentDate}).`,
        fireAt: dayBeforeAt9,
      });
    } else if (todayKey === dayBeforeKey) {
      plan.push({
        id: `order:${order.id}:due_soon:${order.fulfillmentDate}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        kind: 'due_soon',
        fulfillmentDate: order.fulfillmentDate,
        title: 'Order Due Tomorrow',
        body: `Order ${order.orderNumber}${customer} is due tomorrow (${order.fulfillmentDate}).`,
        fireAt: null,
      });
    }

    // 2. Overdue (either already overdue or scheduled for 9 AM the day after fulfillmentDate)
    if (order.overdue || todayKey > order.fulfillmentDate) {
      plan.push({
        id: `order:${order.id}:overdue:${order.fulfillmentDate}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        kind: 'overdue',
        fulfillmentDate: order.fulfillmentDate,
        title: 'Order Overdue',
        body: `Order ${order.orderNumber}${customer} is overdue (was due ${order.fulfillmentDate}).`,
        fireAt: null,
      });
    } else if (now < overdueAt9) {
      plan.push({
        id: `order:${order.id}:overdue:${order.fulfillmentDate}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        kind: 'overdue',
        fulfillmentDate: order.fulfillmentDate,
        title: 'Order Overdue',
        body: `Order ${order.orderNumber}${customer} is now overdue (was due ${order.fulfillmentDate}).`,
        fireAt: overdueAt9,
      });
    }
  }

  return plan;
}
