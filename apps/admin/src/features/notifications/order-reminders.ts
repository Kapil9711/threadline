import type { Order } from '../../api/types.ts';

export type OrderReminderKind = 'due_soon' | 'overdue';

export type PlannedOrderNotification = {
  id: string;
  orderId: string;
  orderNumber: string;
  kind: OrderReminderKind;
  fulfillmentDate: string;
  title: string;
  subtitle: string;
  body: string;
  detailText: string;
  thumbnailImage?: string;
  fireAt: Date | null;
};

const statusLabel: Record<Order['status'], string> = {
  received: 'Received',
  in_progress: 'In progress',
  ready: 'Ready for pickup',
  collected: 'Collected',
  cancelled: 'Cancelled',
};

const paymentStatusLabel: Record<Order['paymentStatus'], string> = {
  unpaid: 'Unpaid',
  partial: 'Partial',
  paid: 'Paid',
};

function formatRupees(paise: number): string {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? `₹${rupees}` : `₹${rupees.toFixed(2)}`;
}

function buildOrderDetailText(order: Order, headline: string): { subtitle: string; detailText: string } {
  const customerName = 'customerName' in order && order.customerName ? order.customerName : undefined;
  const status = statusLabel[order.status];
  const subtitleParts = [order.orderNumber];
  if (customerName) subtitleParts.push(customerName);
  subtitleParts.push(status);

  const lines = [
    headline,
    `Order: ${order.orderNumber}${customerName ? ` · ${customerName}` : ''}`,
    `Status: ${status} · Due: ${order.fulfillmentDate}`,
  ];

  const payment = paymentStatusLabel[order.paymentStatus];
  if (typeof order.totalAmount === 'number') {
    const received = typeof order.paymentAmount === 'number' ? order.paymentAmount : 0;
    const balance = Math.max(0, order.totalAmount - received);
    lines.push(
      balance > 0
        ? `Payment: ${payment} (${formatRupees(received)} / ${formatRupees(order.totalAmount)}, due ${formatRupees(balance)})`
        : `Payment: ${payment} (${formatRupees(order.totalAmount)})`,
    );
  } else {
    lines.push(`Payment: ${payment}`);
  }

  if ('notes' in order && order.notes.trim()) {
    lines.push(`Notes: ${order.notes.trim()}`);
  }

  return {
    subtitle: subtitleParts.join(' · '),
    detailText: lines.join('\n'),
  };
}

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

    const dueBody = `Order ${order.orderNumber}${customer} is due tomorrow (${order.fulfillmentDate}).`;
    const dueDetails = buildOrderDetailText(order, dueBody);
    const thumbnailImage = order.thumbnailImage?.trim() || undefined;

    // 1. Due tomorrow (1 day before fulfillmentDate)
    if (now < dayBeforeAt9) {
      plan.push({
        id: `order:${order.id}:due_soon:${order.fulfillmentDate}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        kind: 'due_soon',
        fulfillmentDate: order.fulfillmentDate,
        title: 'Order Due Tomorrow',
        subtitle: dueDetails.subtitle,
        body: dueBody,
        detailText: dueDetails.detailText,
        thumbnailImage,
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
        subtitle: dueDetails.subtitle,
        body: dueBody,
        detailText: dueDetails.detailText,
        thumbnailImage,
        fireAt: null,
      });
    }

    // 2. Overdue (either already overdue or scheduled for 9 AM the day after fulfillmentDate)
    if (order.overdue || todayKey > order.fulfillmentDate) {
      const overdueBody = `Order ${order.orderNumber}${customer} is overdue (was due ${order.fulfillmentDate}).`;
      const overdueDetails = buildOrderDetailText(order, overdueBody);
      plan.push({
        id: `order:${order.id}:overdue:${order.fulfillmentDate}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        kind: 'overdue',
        fulfillmentDate: order.fulfillmentDate,
        title: 'Order Overdue',
        subtitle: overdueDetails.subtitle,
        body: overdueBody,
        detailText: overdueDetails.detailText,
        thumbnailImage,
        fireAt: null,
      });
    } else if (now < overdueAt9) {
      const overdueBody = `Order ${order.orderNumber}${customer} is now overdue (was due ${order.fulfillmentDate}).`;
      const overdueDetails = buildOrderDetailText(order, overdueBody);
      plan.push({
        id: `order:${order.id}:overdue:${order.fulfillmentDate}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        kind: 'overdue',
        fulfillmentDate: order.fulfillmentDate,
        title: 'Order Overdue',
        subtitle: overdueDetails.subtitle,
        body: overdueBody,
        detailText: overdueDetails.detailText,
        thumbnailImage,
        fireAt: overdueAt9,
      });
    }
  }

  return plan;
}
