import type { Order, OrderStatus } from '../../api/types';

export function partitionOrderTasks(orders: readonly Order[], weekStart?: string, weekEnd?: string) {
  const open = orders.filter((order) => order.status !== 'collected' && order.status !== 'cancelled');
  const overdue = open.filter((order) => order.overdue);
  const dueThisWeek = open.filter((order) => {
    if (order.overdue) return false;
    if (weekStart && weekEnd) {
      return order.fulfillmentDate >= weekStart && order.fulfillmentDate <= weekEnd;
    }
    return true;
  });
  return { dueThisWeek, overdue };
}

/**
 * Flattens paginated order pages and removes duplicates while preserving backend order.
 */
export function mergeOrderPages<T extends { id: string }>(pages: readonly { items: readonly T[] }[] | undefined): T[] {
  if (!pages) return [];
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const page of pages) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export type OrderDueCountdown = {
  isOverdue: boolean;
  urgent: boolean;
  formatted: string;
};

function formatDuration(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const hms = `${hours}h ${minutes}m ${seconds}s`;
  return days > 0 ? `${days}d ${hms}` : hms;
}

/**
 * Computes the live remaining or elapsed time until an open order becomes overdue
 * (midnight local time at the end of `fulfillmentDate`).
 */
export function getOrderDueCountdown(fulfillmentDate: string, status: OrderStatus, nowMs: number): OrderDueCountdown | null {
  if (status === 'collected' || status === 'cancelled') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fulfillmentDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const deadlineMs = new Date(year, month - 1, day + 1, 0, 0, 0, 0).getTime();
  if (Number.isNaN(deadlineMs)) return null;
  const diffMs = deadlineMs - nowMs;
  if (diffMs > 0) {
    const totalSeconds = Math.floor(diffMs / 1000);
    return {
      isOverdue: false,
      urgent: totalSeconds < 86400,
      formatted: formatDuration(totalSeconds),
    };
  }
  return {
    isOverdue: true,
    urgent: true,
    formatted: formatDuration(Math.floor(Math.abs(diffMs) / 1000)),
  };
}
