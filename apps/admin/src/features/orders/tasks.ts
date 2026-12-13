import type { Order } from '../../api/types';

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
