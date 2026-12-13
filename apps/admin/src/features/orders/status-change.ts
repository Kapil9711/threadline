import { orderStatuses, type OrderStatus } from '../../api/types.ts';

export type StatusChange = { from: OrderStatus; to: OrderStatus };

export function nextStatusChange(status: OrderStatus): StatusChange | undefined {
  if (status === 'collected' || status === 'cancelled') return undefined;
  const index = orderStatuses.indexOf(status);
  if (index < 0 || index === orderStatuses.length - 1) return undefined;
  return { from: status, to: orderStatuses[index + 1] };
}
